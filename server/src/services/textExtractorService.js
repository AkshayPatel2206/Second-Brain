const fs = require("fs/promises");
const { pdfParse, PDFParse } = require("pdf-parse"); ''
const mammoth = require("mammoth");

const extractTextFromFile = async (filepath, mimetype) => {
    if (mimetype === "application/pdf") {

        const dataBuffer = await fs.readFile(filepath);

        const parser = new PDFParse({
            data: dataBuffer,
        });

        const result = await parser.getText();
        await parser.destroy();

        return result.text;
    }


    if (mimetype === "text/plain" || mimetype === "text/markdown") {
        return await fs.readFile(filepath, "utf-8");
    }

    if (mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
        const result = await mammoth.extractRawText({ path: filepath });
        return result.value;
    }

    throw new Error("Unsupported file type");
};

module.exports = { extractTextFromFile };
