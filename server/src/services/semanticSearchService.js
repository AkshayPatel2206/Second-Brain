
const { pool } = require("../config/db");
const { generateEmbedding } = require("./embeddingService");

const semanticSearch = async (question, userId, options = {}) => {
    const limit = options.limit || 6;
    const minSimilarity = options.minSimilarity ?? 0.35;

    const documentIds =
        Array.isArray(options.documentIds) && options.documentIds.length > 0
            ? options.documentIds
            : null;

    const collection = options.collection?.trim() || null;

    const queryEmbedding = await generateEmbedding(question);

    const result = await pool.query(
        `WITH vector_matches AS (
            SELECT
                dc.id,
                dc.document_id,
                d.title,
                dc.chunk_index,
                dc.content,
                dc.embedding <=> $1::vector AS distance,
                ROW_NUMBER() OVER (
                    ORDER BY dc.embedding <=> $1::vector
                ) AS v_rank
            FROM document_chunks dc
            JOIN documents d ON d.id = dc.document_id
            WHERE dc.embedding IS NOT NULL
              AND d.user_id = $2
              AND 1 - (dc.embedding <=> $1::vector) >= $4
              AND ($6::uuid[] IS NULL OR d.id = ANY($6))
              AND ($7::text IS NULL OR d.collection = $7)
            ORDER BY dc.embedding <=> $1::vector
            LIMIT 15
        ),

        keyword_matches AS (
            SELECT
                dc.id,
                dc.document_id,
                d.title,
                dc.chunk_index,
                dc.content,
                ROW_NUMBER() OVER (
                    ORDER BY
                        ts_rank_cd(
                            dc.tsv,
                            plainto_tsquery('english', $3)
                        ) DESC
                ) AS k_rank
            FROM document_chunks dc
            JOIN documents d ON d.id = dc.document_id
            WHERE dc.tsv @@ plainto_tsquery('english', $3)
              AND d.user_id = $2
               AND ($6::uuid[] IS NULL OR d.id = ANY($6))
                AND ($7::text IS NULL OR d.collection = $7)
            ORDER BY
                ts_rank_cd(
                    dc.tsv,
                    plainto_tsquery('english', $3)
                ) DESC
            LIMIT 15
        ),

        fused AS (
            SELECT
                COALESCE(v.id, k.id) AS id,
                COALESCE(v.document_id, k.document_id) AS document_id,
                COALESCE(v.title, k.title) AS title,
                COALESCE(v.chunk_index, k.chunk_index) AS chunk_index,
                COALESCE(v.content, k.content) AS content,
                v.distance,

                COALESCE(1.0 / (60 + v.v_rank), 0) +
                COALESCE(1.0 / (60 + k.k_rank), 0)
                AS rrf_score

            FROM vector_matches v
            FULL OUTER JOIN keyword_matches k
                ON v.id = k.id
        ),

        deduplicated AS (
            SELECT
                *,
                ROW_NUMBER() OVER (
                    PARTITION BY content
                    ORDER BY rrf_score DESC
                ) AS duplicate_rank
            FROM fused
        )

        SELECT
            id,
            document_id,
            title,
            chunk_index,
            content,
            distance,
            CASE
                WHEN distance IS NOT NULL THEN 1 - distance
                ELSE NULL
            END AS similarity,
            rrf_score
        FROM deduplicated
        WHERE duplicate_rank = 1
        ORDER BY rrf_score DESC
        LIMIT $5`,

        [
            JSON.stringify(queryEmbedding),
            userId,
            question,
            minSimilarity,
            limit,
            documentIds,
            collection
        ]
    );

    return result.rows;
};

module.exports = { semanticSearch };
