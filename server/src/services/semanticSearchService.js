const { pool } = require("../config/db");
const { generateEmbedding } = require("./embeddingService");

const semanticSearch = async (question, userId) => {
    const queryEmbedding = await generateEmbedding(question);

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
              AND d.user_id = $2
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
        LIMIT 3`,
        [JSON.stringify(queryEmbedding), userId]
    );

    return result.rows;
};

module.exports = { semanticSearch };