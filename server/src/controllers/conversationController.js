const { pool } = require("../config/db");

// Create a new conversation
const createConversation = async (req, res) => {
    try {
        const userId = req.user.id;
        const title = req.body?.title?.trim() || "New Chat";

        const result = await pool.query(
            `INSERT INTO conversations (user_id, title)
             VALUES ($1, $2)
             RETURNING *`,
            [userId, title]
        );

        return res.status(201).json({
            success: true,
            message: "Conversation created successfully",
            conversation: result.rows[0],
        });

    } catch (error) {
        console.error("Create conversation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create conversation",
        });
    }
};

// Get all conversations of logged-in user
const getConversations = async (req, res) => {
    try {
        const userId = req.user.id;

        const result = await pool.query(
            `SELECT id, title, created_at, updated_at
             FROM conversations
             WHERE user_id = $1
             ORDER BY updated_at DESC`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            conversations: result.rows,
        });

    } catch (error) {
        console.error("Get conversations error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversations",
        });
    }
};

// Get one conversation with its messages
const getConversationById = async (req, res) => {
    try {
        const userId = req.user.id;
        const conversationId = req.params.id;

        // Check whether conversation belongs to logged-in user
        const conversationResult = await pool.query(
            `SELECT id, title, created_at, updated_at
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

        // Fetch all messages of this conversation
        const messagesResult = await pool.query(
            `SELECT id, role, content, sources, created_at
             FROM messages
             WHERE conversation_id = $1
             ORDER BY created_at ASC`,
            [conversationId]
        );

        return res.status(200).json({
            success: true,
            conversation: conversationResult.rows[0],
            messages: messagesResult.rows,
        });

    } catch (error) {
        console.error("Get conversation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch conversation",
        });
    }
};

// Rename a conversation
const renameConversation = async (req, res) => {
    try {
        const userId = req.user.id;
        const conversationId = req.params.id;
        const title = req.body.title?.trim();

        if (!title) {
            return res.status(400).json({
                success: false,
                message: "Conversation title is required",
            });
        }

        const result = await pool.query(
            `UPDATE conversations
             SET title = $1, updated_at = CURRENT_TIMESTAMP
             WHERE id = $2 AND user_id = $3
             RETURNING id, title, created_at, updated_at`,
            [title, conversationId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation renamed successfully",
            conversation: result.rows[0],
        });

    } catch (error) {
        console.error("Rename conversation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to rename conversation",
        });
    }
};

// Delete a conversation
const deleteConversation = async (req, res) => {
    try {
        const userId = req.user.id;
        const conversationId = req.params.id;

        // Delete associated messages first to maintain relational integrity
        await pool.query(
            `DELETE FROM messages
             WHERE conversation_id = $1`,
            [conversationId]
        );

        const result = await pool.query(
            `DELETE FROM conversations
             WHERE id = $1 AND user_id = $2
             RETURNING id`,
            [conversationId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Conversation not found",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Conversation deleted successfully",
        });

    } catch (error) {
        console.error("Delete conversation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to delete conversation",
        });
    }
};

module.exports = {
    createConversation,
    getConversations,
    getConversationById,
    renameConversation,
    deleteConversation,
};
