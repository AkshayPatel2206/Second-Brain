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

        const collection = req.body.collection?.trim() || "General";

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
             file_path, content, status,collection,
    source_type)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8,$9,$10)
            RETURNING *`,
            [
                userId,
                title,
                filename,
                fileType,
                fileSize,
                storedPath,
                content,
                "PROCESSING",
                collection,
                "upload"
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


const getDocumentDetails = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT
                id,
                title,
                filename,
                file_type,
                file_size,
                collection,
                source_type,
                content,
                status,
                created_at
             FROM documents
             WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Document not found",
            });
        }

        return res.status(200).json({
            success: true,
            document: result.rows[0],
        });

    } catch (error) {
        console.error("Get document details error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve document details",
        });
    }
};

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

        if (!document.file_path) {
            return res.type("text/markdown").send(document.content || "");
        }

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

        // Delete physical file only for uploaded files (notes have file_path = null)
        if (document.file_path) {
            const absolutePath = path.join(
                __dirname,
                "../../uploads",
                path.basename(document.file_path)
            );

            try {
                await fs.unlink(absolutePath);
            } catch (error) {
                if (error.code !== "ENOENT") {
                    throw error;
                }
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
const createNote = async (req, res) => {
    let documentId;
    let documentSaved = false;

    try {
        const title = req.body.title?.trim();
        const content = req.body.content?.trim();
        const collection = req.body.collection?.trim() || "General";

        if (!title) {
            return res.status(400).json({
                success: false,
                message: "Note title is required",
            });
        }

        if (!content) {
            return res.status(400).json({
                success: false,
                message: "Note content is required",
            });
        }

        const userId = req.user.id;
        const filename = `${title}.md`;
        const fileSize = Buffer.byteLength(content, "utf8");
        const chunks = chunkText(content, 1000, 200);

        if (!chunks.length) {
            return res.status(400).json({
                success: false,
                message: "No readable text found in note",
            });
        }

        const result = await pool.query(
            `INSERT INTO documents
            (user_id, title, filename, file_type, file_size,
             file_path, content, status, collection, source_type)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *`,
            [
                userId,
                title,
                filename,
                "text/markdown",
                fileSize,
                null,
                content,
                "PROCESSING",
                collection,
                "note",
            ]
        );

        documentId = result.rows[0].id;
        documentSaved = true;

        await saveChunks(documentId, chunks);

        const chunkResult = await pool.query(
            `SELECT id, content
             FROM document_chunks
             WHERE document_id = $1
             ORDER BY chunk_index`,
            [documentId]
        );

        for (const chunk of chunkResult.rows) {
            const embedding = await generateEmbedding(chunk.content);
            await saveChunkEmbedding(chunk.id, embedding);
        }

        const completedResult = await pool.query(
            `UPDATE documents
             SET status = 'COMPLETED'
             WHERE id = $1 AND user_id = $2
             RETURNING *`,
            [documentId, userId]
        );

        return res.status(201).json({
            success: true,
            message: "Note created and indexed successfully",
            document: completedResult.rows[0],
            chunks: chunkResult.rows.length,
        });
    } catch (error) {
        console.error("Create note error:", error);

        if (documentSaved) {
            try {
                await pool.query(
                    `DELETE FROM document_chunks WHERE document_id = $1`,
                    [documentId]
                );
                await pool.query(
                    `UPDATE documents SET status = 'FAILED' WHERE id = $1`,
                    [documentId]
                );
            } catch (cleanupError) {
                console.error("Note cleanup failed:", cleanupError);
            }
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create note",
        });
    }
};

const updateDocument = async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const existingResult = await pool.query(
            `SELECT * FROM documents WHERE id = $1 AND user_id = $2`,
            [id, userId]
        );

        if (existingResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Document not found",
            });
        }

        const existing = existingResult.rows[0];
        const nextTitle =
            req.body.title !== undefined ? req.body.title.trim() : existing.title;
        const nextCollection =
            req.body.collection !== undefined
                ? req.body.collection.trim() || "General"
                : existing.collection || "General";

        if (!nextTitle) {
            return res.status(400).json({
                success: false,
                message: "Title cannot be empty",
            });
        }

        const isNote = existing.source_type === "note";
        const contentProvided = req.body.content !== undefined;
        const nextContent =
            isNote && contentProvided ? req.body.content.trim() : existing.content;

        if (isNote && contentProvided && !nextContent) {
            return res.status(400).json({
                success: false,
                message: "Note content cannot be empty",
            });
        }

        const contentChanged = isNote && contentProvided && nextContent !== existing.content;

        if (contentChanged) {
            const chunks = chunkText(nextContent, 1000, 200);
            if (!chunks.length) {
                return res.status(400).json({
                    success: false,
                    message: "No readable text found in note",
                });
            }

            await pool.query(
                `UPDATE documents
                 SET title = $1,
                     filename = $2,
                     collection = $3,
                     content = $4,
                     file_size = $5,
                     status = 'PROCESSING'
                 WHERE id = $6 AND user_id = $7`,
                [
                    nextTitle,
                    `${nextTitle}.md`,
                    nextCollection,
                    nextContent,
                    Buffer.byteLength(nextContent, "utf8"),
                    id,
                    userId,
                ]
            );

            await pool.query(
                `DELETE FROM document_chunks WHERE document_id = $1`,
                [id]
            );

            await saveChunks(id, chunks);

            const chunkResult = await pool.query(
                `SELECT id, content
                 FROM document_chunks
                 WHERE document_id = $1
                 ORDER BY chunk_index`,
                [id]
            );

            for (const chunk of chunkResult.rows) {
                const embedding = await generateEmbedding(chunk.content);
                await saveChunkEmbedding(chunk.id, embedding);
            }

            const completedResult = await pool.query(
                `UPDATE documents
                 SET status = 'COMPLETED'
                 WHERE id = $1 AND user_id = $2
                 RETURNING *`,
                [id, userId]
            );

            return res.status(200).json({
                success: true,
                message: "Note updated and re-indexed successfully",
                document: completedResult.rows[0],
            });
        }

        const updatedFilename = isNote ? `${nextTitle}.md` : existing.filename;
        const updatedResult = await pool.query(
            `UPDATE documents
             SET title = $1,
                 filename = $2,
                 collection = $3
             WHERE id = $4 AND user_id = $5
             RETURNING *`,
            [nextTitle, updatedFilename, nextCollection, id, userId]
        );

        return res.status(200).json({
            success: true,
            message: "Document updated successfully",
            document: updatedResult.rows[0],
        });
    } catch (error) {
        console.error("Update document error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to update document",
        });
    }
};


module.exports = {
    uploadDocument,
    getDocuments,
    getDocumentDetails,
    getDocumentById,
    deleteDocument,
    searchDocument,
    createNote,
    updateDocument,
};
