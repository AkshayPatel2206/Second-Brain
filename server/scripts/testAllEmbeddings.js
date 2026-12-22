const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const { generateEmbedding } = require("../src/services/embeddingService");

const test = async () => {
    try {
        const result = await pool.query(
            `SELECT id, content
             FROM document_chunks
             WHERE embedding IS NULL
             ORDER BY created_at ASC`
        );

        console.log("Number of chunks to embed:", result.rows.length);

        for (const chunk of result.rows) {
            console.log("Processing Chunk...", chunk.id);

            const embedding = await generateEmbedding(chunk.content);

            await pool.query(
                `UPDATE document_chunks
                 SET embedding = $1
                 WHERE id = $2`,
                [JSON.stringify(embedding), chunk.id]
            );

            console.log("Embedding saved:", embedding.length);
        }

        console.log("All embeddings generated successfully.");
    } catch (error) {
        console.log("Error:", error);
    } finally {
        await pool.end();
    }
};

test();
