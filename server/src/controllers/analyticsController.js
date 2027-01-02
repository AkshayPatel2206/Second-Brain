const { pool } = require("../config/db");

const getAnalyticsSummary = async (req, res) => {
    try {
        const userId = req.user.id;

        const [docsResult, chunksResult, collectionsResult, chatResult] =
            await Promise.all([
                pool.query(
                    `SELECT
                        COUNT(*) FILTER (WHERE COALESCE(source_type, 'upload') != 'note')::int AS total_documents,
                        COUNT(*) FILTER (WHERE source_type = 'note')::int AS total_notes,
                        COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS completed_items,
                        COUNT(*) FILTER (WHERE status = 'PROCESSING')::int AS processing_items,
                        COUNT(*) FILTER (WHERE status = 'FAILED')::int AS failed_items
                     FROM documents
                     WHERE user_id = $1`,
                    [userId]
                ),
                pool.query(
                    `SELECT
                        COUNT(dc.id)::int AS total_chunks,
                        COUNT(dc.embedding)::int AS embedded_chunks
                     FROM document_chunks dc
                     JOIN documents d ON d.id = dc.document_id
                     WHERE d.user_id = $1`,
                    [userId]
                ),
                pool.query(
                    `SELECT
                        COALESCE(NULLIF(TRIM(collection), ''), 'General') AS collection,
                        COUNT(*)::int AS count
                     FROM documents
                     WHERE user_id = $1
                     GROUP BY COALESCE(NULLIF(TRIM(collection), ''), 'General')
                     ORDER BY count DESC, collection ASC`,
                    [userId]
                ),
                pool.query(
                    `SELECT
                        (SELECT COUNT(*)::int FROM conversations WHERE user_id = $1) AS total_conversations,
                        (SELECT COUNT(*)::int
                         FROM messages m
                         JOIN conversations c ON c.id = m.conversation_id
                         WHERE c.user_id = $1) AS total_messages,
                        COUNT(*)::int AS total_queries,
                        COALESCE(ROUND(AVG(latency_ms))::int, 0) AS avg_latency_ms,
                        COALESCE(ROUND(AVG(retrieved_chunks), 1)::float, 0) AS avg_retrieved_chunks
                     FROM rag_logs
                     WHERE user_id = $1`,
                    [userId]
                ),
            ]);

        return res.status(200).json({
            success: true,
            summary: {
                documents: docsResult.rows[0],
                chunks: chunksResult.rows[0],
                collections: collectionsResult.rows,
                chat: chatResult.rows[0],
            },
        });
    } catch (error) {
        console.error("Analytics summary error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch analytics summary",
        });
    }
};

module.exports = { getAnalyticsSummary };
