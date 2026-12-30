const express = require("express");
const router = express.Router();

const { searchDocuments } = require("../controllers/searchController");
const { protect } = require("../middleware/auth.middleware");
const { validateBody } = require("../middleware/validateMiddleware");
const { semanticSearchSchema } = require("../validators/schemas");

router.post("/semantic", protect, validateBody(semanticSearchSchema), searchDocuments);

module.exports = router;