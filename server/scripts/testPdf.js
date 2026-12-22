const path = require("path");
const { extractTextFromFile } = require("../src/services/textExtractorService");

const filepath = path.resolve(__dirname, "../uploads/1790949744430-Assignment_6.pdf");

const test = async () => {
    try {
        const text = await extractTextFromFile(filepath, "application/pdf");
        console.log("Extracted text:");
        console.log(text);
    } catch (error) {
        console.log("Error");
        console.log(error);
    }
};

test();
