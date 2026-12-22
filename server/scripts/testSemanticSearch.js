const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const { generateEmbedding } = require("../src/services/embeddingService");

const semanticSearch = async (question) => {
    try {
        // 1. Convert the user's question into a vector
        const queryEmbedding = await generateEmbedding(question);

        console.log("Question:", question);
        console.log("Query embedding length:", queryEmbedding.length);

        // 2. Find the closest matching document chunks
        const result = await pool.query(
            `WITH ranked_chunks AS (
                SELECT
                    dc.id,
                    dc.document_id,
                    d.title,
                    dc.chunk_index,
                    dc.content,
                    dc.embedding <=> $1::vector AS distance,
                    ROW_NUMBER() OVER (
                        PARTITION BY dc.content
                        ORDER BY dc.embedding <=> $1::vector
                    ) AS duplicate_rank
                FROM document_chunks dc
                JOIN documents d ON d.id = dc.document_id
                WHERE dc.embedding IS NOT NULL
            )
            SELECT
                id,
                document_id,
                title,
                chunk_index,
                content,
                distance,
                1 - distance AS similarity
            FROM ranked_chunks
            WHERE duplicate_rank = 1
            ORDER BY distance
            LIMIT 3;`,
            [JSON.stringify(queryEmbedding)]
        );

        // 3. Display the best matches
        console.log("\nTop matching chunks:");

        result.rows.forEach((row, index) => {
            console.log(`\nResult ${index + 1}`);
            console.log("Chunk ID:", row.id);
            console.log("Chunk index:", row.chunk_index);
            console.log("Distance:", Number(row.distance).toFixed(4));
            console.log("Similarity:", Number(row.similarity).toFixed(4));
            console.log("Content:", row.content.slice(0, 300));
        });
    } catch (error) {
        console.error("Semantic search failed:", error);
    } finally {
        await pool.end();
    }
};

semanticSearch(
    "Explain capacitor charging and RLC transients"
);
