const { extractTextFromPDF } = require("./src/services/pdfService");

const filepath = "./uploads/1790949744430-Assignment_6.pdf";

const test = async () => {
    try {
        const text = await extractTextFromPDF(filepath);
        console.log("Extracted text:");
        console.log(text);
    } catch (error) {
        console.log("Error");
        console.log(error);
    }
}

test();