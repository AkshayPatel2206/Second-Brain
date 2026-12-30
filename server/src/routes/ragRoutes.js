const express = require("express");
const router = express.Router();

const {
    answerQuestion,
    streamQuestion
} = require("../controllers/ragController");
const { protect } = require("../middleware/auth.middleware");
const { validateBody } = require("../middleware/validateMiddleware");
const { ragAskSchema } = require("../validators/schemas");

router.post("/ask", protect, validateBody(ragAskSchema), answerQuestion);
router.post("/ask/stream", protect, validateBody(ragAskSchema), streamQuestion);

module.exports = router;
