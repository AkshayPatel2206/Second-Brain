const multer = require("multer");
const path = require("path");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, "uploads/");
    },
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${file.originalname}`;
        cb(null, uniqueName);
    }
})
const fileFilter = (req, file, cb) => {
    const allowedTypes = [
        "application/pdf",
        "text/plain",
        "text/markdown",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ];

    const isMarkdown = path.extname(file.originalname).toLowerCase() === ".md";

    if (allowedTypes.includes(file.mimetype) || isMarkdown) {
        cb(null, true);
    } else {
        cb(new Error("Only PDF, TXT,MD, and DOCX files are allowed"));
    }
};


const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } });
module.exports = upload;
