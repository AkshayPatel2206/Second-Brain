const express = require("express");
const router = express.Router();

const { answerQuestion } = require("../controllers/ragController");
const { protect } = require("../middleware/auth.middleware");

router.post("/ask", protect, answerQuestion);

module.exports = router;