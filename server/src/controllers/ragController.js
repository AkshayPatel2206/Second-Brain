const {
    generateAnswer,
    streamAnswer
} = require("../services/ragService");
const { pool } = require("../config/db");

const logRagQuery = async ({
    userId,
    conversationId,
    latencyMs,
    retrievedChunks,
    wasAborted = false,
}) => {
    try {
        await pool.query(
            `INSERT INTO rag_logs
             (user_id, conversation_id, latency_ms, retrieved_chunks, was_aborted)
             VALUES ($1, $2, $3, $4, $5)`,
            [userId, conversationId, latencyMs, retrievedChunks, wasAborted]
        );
    } catch (err) {
        console.error("Failed to record RAG log:", err.message);
    }
};

const answerQuestion = async (req, res) => {
    try {
        const {
            question,
            conversationId,
            documentIds,
            collection
        } = req.body;

        if (!question || typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required",
            });
        }

        if (!conversationId) {
            return res.status(400).json({
                success: false,
                message: "Conversation ID is required",
            });
        }

        const userId = req.user.id;
        const trimmedQuestion = question.trim();
        const startTime = Date.now();

        // 1. Verify conversation belongs to logged-in user
        const conversationResult = await pool.query(
            `SELECT id, title
             FROM conversations
             WHERE id = $1 AND user_id = $2`,
            [conversationId, userId]
        );

        if (conversationResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        const historyResult = await pool.query(
            `SELECT role, content
     FROM messages
     WHERE conversation_id = $1
     ORDER BY created_at DESC, id DESC
     LIMIT 6`,
            [conversationId]
        );

        const history = historyResult.rows.reverse();

        // 2. Save user's message
        const userMsgResult = await pool.query(
            `INSERT INTO messages (conversation_id, role, content)
             VALUES ($1, $2, $3)
             RETURNING id, role, content, created_at`,
            [conversationId, "user", trimmedQuestion]
        );



        // 3. Generate RAG answer
        const result = await generateAnswer(
            trimmedQuestion,
            userId,
            history,
            {
                documentIds,
                collection,
            }
        );

        // 4. Save assistant's answer and sources
        const assistantMsgResult = await pool.query(
            `INSERT INTO messages
             (conversation_id, role, content, sources)
             VALUES ($1, $2, $3, $4)
             RETURNING id, role, content, sources, created_at`,
            [
                conversationId,
                "assistant",
                result.answer,
                JSON.stringify(result.sources),
            ]
        );

        // 5. Auto-rename conversation if it has default / empty title
        const currentTitle = conversationResult.rows[0].title;
        let updatedTitle = currentTitle;
        if (!currentTitle || currentTitle === "New Chat" || currentTitle === "Untitled") {
            updatedTitle = trimmedQuestion.length > 40
                ? trimmedQuestion.slice(0, 37) + "..."
                : trimmedQuestion;

            await pool.query(
                `UPDATE conversations
                 SET title = $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2 AND user_id = $3`,
                [updatedTitle, conversationId, userId]
            );
        } else {
            await pool.query(
                `UPDATE conversations
                 SET updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1 AND user_id = $2`,
                [conversationId, userId]
            );
        }
        await logRagQuery({
            userId,
            conversationId,
            latencyMs: Date.now() - startTime,
            retrievedChunks: result.sources?.length || 0,
        });

        return res.status(200).json({
            success: true,
            conversationId,
            question: trimmedQuestion,
            answer: result.answer,
            sources: result.sources,
            title: updatedTitle,
            userMessage: userMsgResult.rows[0],
            assistantMessage: assistantMsgResult.rows[0],
        });

    } catch (error) {
        console.error("RAG answer error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to generate an answer",
        });
    }
};


const streamQuestion = async (req, res) => {
    try {
        const {
            question,
            conversationId,
            documentIds,
            collection
        } = req.body;

        // 1. Validate question
        if (!question || typeof question !== "string" || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required",
            });
        }

        // 2. Validate conversation ID
        if (!conversationId) {
            return res.status(400).json({
                success: false,
                message: "Conversation ID is required",
            });
        }

        const userId = req.user.id;
        const trimmedQuestion = question.trim();
        const startTime = Date.now();

        // 3. Verify conversation ownership
        const conversationResult = await pool.query(
            `SELECT id, title
             FROM conversations
             WHERE id = $1 AND user_id = $2`,
            [conversationId, userId]
        );

        if (conversationResult.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        // 4. Fetch previous 6 messages
        const historyResult = await pool.query(
            `SELECT role, content
             FROM messages
             WHERE conversation_id = $1
             ORDER BY created_at DESC, id DESC
             LIMIT 6`,
            [conversationId]
        );

        const history = historyResult.rows.reverse();

        // 5. Save user message
        const userMsgResult = await pool.query(
            `INSERT INTO messages (conversation_id, role, content)
             VALUES ($1, $2, $3)
             RETURNING id, role, content, created_at`,
            [conversationId, "user", trimmedQuestion]
        );

        // 6. Set SSE headers
        res.setHeader("Content-Type", "text/event-stream");
        res.setHeader("Cache-Control", "no-cache, no-transform");
        res.setHeader("Connection", "keep-alive");
        res.setHeader("X-Accel-Buffering", "no");

        res.flushHeaders?.();

        // 7. Track client disconnect
        let clientClosed = false;

        // Use response close to detect an actual disconnected client.
        res.on("close", () => {
            if (!res.writableEnded) {
                clientClosed = true;
            }
        });

        // 8. SSE event helper
        const sendEvent = (event, data) => {
            if (!clientClosed && !res.destroyed) {
                res.write(
                    `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
                );
            }
        };

        let sources = [];

        // 9. Stream answer
        const fullAnswer = await streamAnswer(
            trimmedQuestion,
            userId,
            history,
            {
                onSources: (newSources) => {
                    sources = newSources;

                    sendEvent("sources", {
                        sources: newSources,
                    });
                },

                onChunk: (text) => {
                    sendEvent("chunk", {
                        text,
                    });
                },

                shouldAbort: () => clientClosed,
            },
            {
                documentIds,
                collection,
            }
        );
        await logRagQuery({
            userId,
            conversationId,
            latencyMs: Date.now() - startTime,
            retrievedChunks: sources.length,
            wasAborted: clientClosed,
        });

        // 10. Save assistant answer if non-empty
        let assistantMessage = null;

        if (fullAnswer.trim()) {
            const assistantMsgResult = await pool.query(
                `INSERT INTO messages
                 (conversation_id, role, content, sources)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id, role, content, sources, created_at`,
                [
                    conversationId,
                    "assistant",
                    fullAnswer,
                    JSON.stringify(sources),
                ]
            );

            assistantMessage = assistantMsgResult.rows[0];

            // 11. Update conversation title
            const currentTitle = conversationResult.rows[0].title;

            let updatedTitle = currentTitle;

            if (
                !currentTitle ||
                currentTitle === "New Chat" ||
                currentTitle === "Untitled"
            ) {
                updatedTitle = trimmedQuestion.length > 40
                    ? trimmedQuestion.slice(0, 37) + "..."
                    : trimmedQuestion;
            }

            await pool.query(
                `UPDATE conversations
                 SET title = $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2 AND user_id = $3`,
                [updatedTitle, conversationId, userId]
            );

            // 12. Send completion event
            sendEvent("done", {
                title: updatedTitle,
                assistantMessage,
            });
        }

        // 13. Close SSE connection
        if (!clientClosed && !res.destroyed) {
            res.end();
        }

    } catch (error) {
        console.error("RAG streaming error:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Failed to generate an answer",
            });
        }

        if (!res.destroyed && !res.writableEnded) {
            res.write(
                `event: error\ndata: ${JSON.stringify({
                    message: "Failed to generate an answer",
                })}\n\n`
            );

            res.end();
        }
    }
};

module.exports = {
    answerQuestion,
    streamQuestion,
};
