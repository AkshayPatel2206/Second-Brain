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
const { validateBody } = require("../middleware/validateMiddleware");
const {
    createConversationSchema,
    renameConversationSchema,
} = require("../validators/schemas");

router.post("/", protect, validateBody(createConversationSchema), createConversation);
router.get("/", protect, getConversations);
router.get("/:id", protect, getConversationById);
router.patch("/:id", protect, validateBody(renameConversationSchema), renameConversation);
router.delete("/:id", protect, deleteConversation);

module.exports = router;