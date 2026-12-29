const express = require("express");
const upload = require("../middleware/uploadMiddleware");
const {
    uploadDocument,
    getDocuments,
    getDocumentDetails,
    getDocumentById,
    deleteDocument,
    searchDocument,
    createNote,
    updateDocument,
} = require("../controllers/documentController");
const { protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.post(
    "/upload",
    protect,
    upload.single("document"),
    uploadDocument
);
router.post("/note", protect, createNote);
router.get("/", protect, getDocuments);
router.get("/search", protect, searchDocument);
router.get("/:id/details", protect, getDocumentDetails);
router.get("/:id", protect, getDocumentById);
router.patch("/:id", protect, updateDocument);
router.delete("/:id", protect, deleteDocument);

module.exports = router;