const express = require("express");
const router = express.Router();

const {
    answerQuestion,
    streamQuestion
} = require("../controllers/ragController");
const { protect } = require("../middleware/auth.middleware");

router.post("/ask", protect, answerQuestion);
router.post("/ask/stream", protect, streamQuestion);

module.exports = router;