const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const { generateEmbedding } = require("../src/services/embeddingService");

const test = async () => {
    try {
        // Get one chunk
        const result = await pool.query(
            `SELECT id, content
             FROM document_chunks
             ORDER BY created_at DESC
             LIMIT 1`
        );

        const chunk = result.rows[0];

        if (!chunk) {
            console.log("No chunks found.");
            return;
        }

        console.log("Chunk ID:", chunk.id);
        console.log("Generating embedding...");

        // Generate embedding
        const embedding = await generateEmbedding(chunk.content);

        console.log("Embedding length:", embedding.length);

        // Save embedding
        await pool.query(
            `UPDATE document_chunks
             SET embedding = $1
             WHERE id = $2`,
            [JSON.stringify(embedding), chunk.id]
        );

        console.log("Embedding saved successfully.");
    } catch (error) {
        console.error("Error:", error);
    } finally {
        await pool.end();
    }
};

test();
