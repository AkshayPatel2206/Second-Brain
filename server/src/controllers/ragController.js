const { generateAnswer } = require("../services/ragService");
const { pool } = require("../config/db");

const answerQuestion = async (req, res) => {
    try {
        const { question, conversationId } = req.body;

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
            userId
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

module.exports = { answerQuestion };
