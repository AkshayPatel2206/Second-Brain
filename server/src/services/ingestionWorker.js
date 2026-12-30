
const { pool } = require("../config/db");
const {
    generateEmbedding,
    saveChunkEmbedding,
} = require("./embeddingService");

const BATCH_SIZE = 3;

// In-memory queue
const queue = [];
const queuedDocuments = new Set();

let workerRunning = false;

const enqueueDocument = (documentId, userId) => {
    if (queuedDocuments.has(documentId)) {
        return;
    }

    queuedDocuments.add(documentId);

    queue.push({
        documentId,
        userId,
    });

    console.log(`Document ${documentId} added to ingestion queue`);

    // Start worker without blocking the HTTP request
    processQueue();
};

const processQueue = async () => {
    if (workerRunning) return;

    workerRunning = true;

    try {
        while (queue.length > 0) {
            const { documentId, userId } = queue.shift();

            try {
                await processDocument(documentId, userId);
            } catch (error) {
                console.error(
                    `Unexpected ingestion error for document ${documentId}:`,
                    error
                );
            } finally {
                queuedDocuments.delete(documentId);
            }
        }
    } finally {
        workerRunning = false;

        // Handle any jobs added while the worker was finishing.
        if (queue.length > 0) {
            processQueue();
        }
    }
};

const processDocument = async (documentId, userId) => {
    try {
        // Get total and already processed chunks.
        const progressResult = await pool.query(
            `SELECT
                COUNT(*)::int AS total_chunks,
                COUNT(embedding)::int AS processed_chunks
             FROM document_chunks
             WHERE document_id = $1`,
            [documentId]
        );

        const totalChunks = progressResult.rows[0].total_chunks;
        let processedChunks = progressResult.rows[0].processed_chunks;

        await pool.query(
            `UPDATE documents
             SET total_chunks = $1,
                 processed_chunks = $2,
                 error_message = NULL
             WHERE id = $3 AND user_id = $4`,
            [totalChunks, processedChunks, documentId, userId]
        );

        // Fetch only chunks that don't have embeddings yet.
        const result = await pool.query(
            `SELECT id, content
             FROM document_chunks
             WHERE document_id = $1
             AND embedding IS NULL
             ORDER BY chunk_index`,
            [documentId]
        );

        const pendingChunks = result.rows;

        console.log(
            `Processing document ${documentId}: ${pendingChunks.length} chunks remaining`
        );

        // Process chunks in batches of 3.
        for (let i = 0; i < pendingChunks.length; i += BATCH_SIZE) {
            const batch = pendingChunks.slice(i, i + BATCH_SIZE);

            const results = await Promise.allSettled(
                batch.map(async (chunk) => {
                    const embedding = await generateEmbedding(chunk.content);

                    await saveChunkEmbedding(chunk.id, embedding);
                })
            );

            const failedResult = results.find(
                (result) => result.status === "rejected"
            );

            if (failedResult) {
                throw failedResult.reason;
            }

            processedChunks += batch.length;

            // Save progress after every successful batch.
            await pool.query(
                `UPDATE documents
                 SET processed_chunks = $1
                 WHERE id = $2 AND user_id = $3`,
                [processedChunks, documentId, userId]
            );

            console.log(
                `Document ${documentId}: ${processedChunks}/${totalChunks} chunks processed`
            );
        }

        // Mark document as completed.
        await pool.query(
            `UPDATE documents
             SET status = 'COMPLETED',
                 processed_chunks = total_chunks,
                 error_message = NULL
             WHERE id = $1 AND user_id = $2`,
            [documentId, userId]
        );

        console.log(`Document ${documentId} ingestion completed`);

    } catch (error) {
        console.error(
            `Document ${documentId} ingestion failed:`,
            error
        );

        // Remove partial chunks and mark document as failed.
        try {
            await pool.query(
                `DELETE FROM document_chunks
                 WHERE document_id = $1`,
                [documentId]
            );

            await pool.query(
                `UPDATE documents
                 SET status = 'FAILED',
                     processed_chunks = 0,
                     error_message = $1
                 WHERE id = $2 AND user_id = $3`,
                [
                    error.message || "Document processing failed",
                    documentId,
                    userId,
                ]
            );
        } catch (cleanupError) {
            console.error(
                `Document ${documentId} cleanup failed:`,
                cleanupError
            );
        }
    }
};

// Recover documents left in PROCESSING after a server restart.
const recoverPendingDocuments = async () => {
    const result = await pool.query(
        `SELECT id, user_id
         FROM documents
         WHERE status = 'PROCESSING'
         ORDER BY created_at ASC`
    );

    console.log(
        `Recovering ${result.rows.length} pending documents`
    );

    for (const document of result.rows) {
        enqueueDocument(document.id, document.user_id);
    }
};

module.exports = {
    enqueueDocument,
    recoverPendingDocuments,
};
