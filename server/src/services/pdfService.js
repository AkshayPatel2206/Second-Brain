const fs = require("fs");
const { pdfParse, PDFParse } = require("pdf-parse"); ''

const extractTextFromPDF = async (filepath) => {
    const dataBuffer = fs.readFileSync(filepath);

    const parser = new PDFParse({
        data: dataBuffer,
    });

    const result = await parser.getText();
    await parser.destroy();

    return result.text;
}

module.exports = { extractTextFromPDF };