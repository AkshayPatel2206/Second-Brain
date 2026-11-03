const express = require("express");
const router = express.Router();

const {
    createConversation,
    getConversations,
    getConversationById,
    renameConversation,
    deleteConversation
} = require("../controllers/conversationController");
const { protect } = require("../middleware/auth.middleware");

router.post("/", protect, createConversation);
router.get("/", protect, getConversations);
router.get("/:id", protect, getConversationById);
router.patch("/:id", protect, renameConversation);
router.delete("/:id", protect, deleteConversation);
module.exports = router;        