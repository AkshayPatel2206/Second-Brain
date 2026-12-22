const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const {
    generateEmbedding,
    saveChunkEmbedding,
} = require("../src/services/embeddingService");

const backfillEmbeddings = async () => {
    try {
        const result = await pool.query(`
            SELECT dc.id, dc.content, d.title
            FROM document_chunks dc
            JOIN documents d ON d.id = dc.document_id
            WHERE dc.embedding IS NULL
              AND d.user_id = 1
            ORDER BY d.title, dc.chunk_index
        `);

        console.log("Chunks needing embeddings:", result.rows.length);

        for (const chunk of result.rows) {
            console.log(`Generating embedding: ${chunk.title}, chunk ${chunk.id}`);

            const embedding = await generateEmbedding(chunk.content);
            await saveChunkEmbedding(chunk.id, embedding);

            console.log("Saved successfully.");
        }

        console.log("\nEmbedding backfill completed.");
    } catch (error) {
        console.error("Embedding backfill failed:", error);
    } finally {
        await pool.end();
    }
};

backfillEmbeddings();
