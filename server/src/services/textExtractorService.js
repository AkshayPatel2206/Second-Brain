const fs = require("fs/promises");
const { PDFParse } = require("pdf-parse");
const mammoth = require("mammoth");

const extractTextFromBuffer = async (buffer, mimetype) => {
    if (!buffer || !Buffer.isBuffer(buffer)) {
        throw new Error("Invalid file buffer");
    }

    if (mimetype === "application/pdf") {
        const parser = new PDFParse({
            data: buffer,
        });

        try {
            const result = await parser.getText();
            return result.text;
        } finally {
            await parser.destroy();
        }
    }

    if (mimetype === "text/plain" || mimetype === "text/markdown") {
        return buffer.toString("utf-8");
    }

    if (
        mimetype ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    ) {
        const result = await mammoth.extractRawText({ buffer });
        return result.value;
    }

    throw new Error("Unsupported file type");
};

const extractTextFromFile = async (filepath, mimetype) => {
    const dataBuffer = await fs.readFile(filepath);
    return extractTextFromBuffer(dataBuffer, mimetype);
};

module.exports = {
    extractTextFromBuffer,
    extractTextFromFile,
};
