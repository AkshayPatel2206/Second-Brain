const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const { chunkText, saveChunks } = require("../src/services/chunkService");
const {
    generateEmbedding,
    saveChunkEmbedding,
} = require("../src/services/embeddingService");

const backfillDocuments = async () => {
    try {
        const result = await pool.query(`
            SELECT d.id, d.title, d.content
            FROM documents d
            WHERE d.content IS NOT NULL
              AND LENGTH(TRIM(d.content)) > 0
              AND NOT EXISTS (
                  SELECT 1
                  FROM document_chunks dc
                  WHERE dc.document_id = d.id
              )
            ORDER BY d.created_at
        `);

        console.log("Documents to process:", result.rows.length);

        for (const document of result.rows) {
            console.log(`\nProcessing: ${document.title}`);

            const chunks = chunkText(document.content);
            await saveChunks(document.id, chunks);

            const chunkResult = await pool.query(
                `SELECT id, content
                 FROM document_chunks
                 WHERE document_id = $1
                 ORDER BY chunk_index`,
                [document.id]
            );

            for (const chunk of chunkResult.rows) {
                const embedding = await generateEmbedding(chunk.content);
                await saveChunkEmbedding(chunk.id, embedding);
                console.log(`Embedded chunk: ${chunk.id}`);
            }

            console.log(`Completed: ${document.title}`);
        }

        console.log("\nBackfill finished successfully.");
    } catch (error) {
        console.error("Backfill failed:", error);
    } finally {
        await pool.end();
    }
};

backfillDocuments();
