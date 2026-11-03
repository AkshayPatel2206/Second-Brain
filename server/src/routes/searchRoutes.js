const express = require("express");
const router = express.Router();

const { searchDocuments } = require("../controllers/searchController");
const { protect } = require("../middleware/auth.middleware");

router.post("/semantic", protect, searchDocuments);

module.exports = router;    