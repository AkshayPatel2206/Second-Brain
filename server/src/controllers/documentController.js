const { pool } = require("../config/db");
const fs = require("fs/promises");
const path = require("path");
const { extractTextFromFile } = require("../services/textExtractorService");
const { chunkText, saveChunks } = require("../services/chunkService");
const {
    generateEmbedding,
    saveChunkEmbedding
} = require("../services/embeddingService");

const uploadDocument = async (req, res) => {
    let filepath;
    let documentId;
    let documentSaved = false;

    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded"
            });
        }

        filepath = req.file.path;

        const userId = req.user.id;
        const title = path.parse(req.file.originalname).name;
        const filename = req.file.originalname;
        const fileType = filename.toLowerCase().endsWith(".md")
            ? "text/markdown"
            : req.file.mimetype;
        const fileSize = req.file.size;
        const storedPath = `uploads/${req.file.filename}`;

        // 1. Extract text from File
        const content = await extractTextFromFile(filepath, fileType);

        if (!content || !content.trim()) {
            throw new Error("No readable text found in File");
        }

        // 2. Split text into chunks
        const chunks = chunkText(content, 1000, 200);

        if (!chunks.length) {
            throw new Error("No chunks generated from File");
        }

        // 3. Save document with PROCESSING status
        const result = await pool.query(
            `INSERT INTO documents
            (user_id, title, filename, file_type, file_size,
             file_path, content, status)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *`,
            [
                userId,
                title,
                filename,
                fileType,
                fileSize,
                storedPath,
                content,
                "PROCESSING"
            ]
        );

        documentId = result.rows[0].id;
        documentSaved = true;

        // 4. Save chunks
        await saveChunks(documentId, chunks);

        // 5. Fetch saved chunks
        const chunkResult = await pool.query(
            `SELECT id, content
             FROM document_chunks
             WHERE document_id = $1
             ORDER BY chunk_index`,
            [documentId]
        );

        // 6. Generate and save embeddings
        for (const chunk of chunkResult.rows) {
            const embedding = await generateEmbedding(chunk.content);

            await saveChunkEmbedding(chunk.id, embedding);
        }

        // 7. Mark as completed after every embedding is saved
        const completedResult = await pool.query(
            `UPDATE documents
             SET status = 'COMPLETED'
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [documentId, userId]
        );

        return res.status(201).json({
            success: true,
            message: "Document uploaded and processed successfully",
            document: completedResult.rows[0],
            chunks: chunkResult.rows.length
        });

    } catch (error) {
        console.error("Error uploading document:", error);

        if (documentSaved) {
            try {
                await pool.query(
                    `DELETE FROM document_chunks
                     WHERE document_id = $1`,
                    [documentId]
                );

                await pool.query(
                    `UPDATE documents
                     SET status = 'FAILED'
                     WHERE id = $1`,
                    [documentId]
                );
            } catch (cleanupError) {
                console.error("Processing cleanup failed:", cleanupError);
            }
        } else if (filepath) {
            await fs.unlink(filepath).catch((unlinkError) => {
                console.error("File cleanup failed:", unlinkError);
            });
        }

        return res.status(500).json({
            success: false,
            message: "Document upload or processing failed"
        });
    }
};

const getDocuments = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT * FROM documents
             WHERE user_id = $1
             ORDER BY created_at DESC`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            count: result.rows.length,
            documents: result.rows
        });
    } catch (error) {
        console.error("Error fetching documents", error);
        return res.status(500).json({ success: false, message: "Failed to fetch documents" });
    }
}

const getDocumentById = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT * FROM documents
             WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        const document = result.rows[0];
        const absolutePath = path.resolve(
            __dirname,
            "../../",
            document.file_path
        );

        return res.sendFile(absolutePath, (error) => {
            if (error && !res.headersSent) {
                console.error("View document error:", error);
                res.status(500).json({
                    success: false,
                    message: "Failed to retrieve document"
                });
            }
        });


    } catch (error) {
        console.error("Get document error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve document"
        });
    }
}


const deleteDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT file_path FROM documents
             WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Document not found"
            });
        }

        const document = result.rows[0];

        const absolutePath = path.join(
            __dirname,
            "../../uploads",
            path.basename(document.file_path)
        );

        //Delete Physical file

        try {
            await fs.unlink(absolutePath);
        } catch (error) {
            if (error.code !== "ENOENT") {
                throw error;
            }
        }

        await pool.query(
            `DELETE FROM documents
             WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully"
        });
    } catch (error) {
        console.error("Delete document error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete document"
        });
    }
}

const searchDocument = async (req, res) => {
    try {
        const { q } = req.query;
        const userId = req.user.id;

        if (!q || !q.trim()) {
            return res.status(400).json({
                success: false,
                message: "Search query is required"
            });
        }

        const searchTerm = `%${q.trim()}%`;
        const result = await pool.query(
            `SELECT * FROM documents
             WHERE user_id = $1
             AND (
                 title ILIKE $2
                 OR filename ILIKE $2
             )
             ORDER BY created_at DESC`,
            [userId, searchTerm]
        );
        return res.status(200).json({
            success: true,
            count: result.rows.length,
            documents: result.rows
        });
    } catch (error) {
        console.error("Search documents error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to search documents"
        });
    }
}
module.exports = { uploadDocument, getDocuments, getDocumentById, deleteDocument, searchDocument };