const { chunkText } = require("../src/services/chunkService");

const text = `
This is the first paragraph. It contains some information about the Second Brain project.

This is the second paragraph. It contains information about documents, PDFs, and text extraction.

This is the third paragraph. Later we will use these chunks for embeddings and RAG.
`;

const chunks = chunkText(text, 100, 20);

console.log("Total chunks:", chunks.length);

chunks.forEach((chunk, index) => {
    console.log("\n--------------------");
    console.log("Chunk:", index);
    console.log("Length:", chunk.length);
    console.log(chunk);
});
