const { pool } = require("../config/db");

const chunkText = (
    text,
    chunkSize = 1000,
    chunkOverlap = 200
) => {
    const separators = ["\n\n", "\n", ".", " "]

    const splitText = (text, separator) => {
        if (separator === "") {
            return text.split("");
        }
        return text.split(separator);
    }

    const recursiveSplit = (text, separatorIndex) => {
        if (separatorIndex >= separators.length) {
            const slices = [];
            for (let i = 0; i < text.length; i += chunkSize) {
                slices.push(text.slice(i, i + chunkSize));
            }
            return slices;
        }

        if (text.length <= chunkSize) {
            return [text];
        }
        const separator = separators[separatorIndex];
        const parts = splitText(text, separator);

        let chunks = [];
        let currentChunk = "";

        for (const part of parts) {
            const newChunk = currentChunk ? `${currentChunk}${separator}${part}` : part;

            if (newChunk.length <= chunkSize) {
                currentChunk = newChunk;
            }
            else {
                if (currentChunk) {
                    chunks.push(currentChunk);
                }

                if (part.length > chunkSize) {
                    const smallerchunk = recursiveSplit(part, separatorIndex + 1);
                    chunks.push(...smallerchunk);
                    currentChunk = "";
                }
                else {
                    currentChunk = part;
                }
            }

        }

        if (currentChunk) {
            chunks.push(currentChunk);
        }

        return chunks;

    }

    const cleanedText = text.replace(/\r\n/g, "\n").trim();

    const chunks = recursiveSplit(cleanedText, 0);

    const overlappedChunk = [];

    for (let i = 0; i < chunks.length; i++) {
        let chunk = chunks[i];

        if (i > 0) {
            const prevChunk = chunks[i - 1];
            const overlap = prevChunk.slice(-chunkOverlap);

            chunk = overlap + " " + chunk;
        }
        overlappedChunk.push(chunk.trim());



    }
    return overlappedChunk;
}

const saveChunks = async (documentId, chunks) => {

    for (let i = 0; i < chunks.length; i++) {

        await pool.query(
            `INSERT INTO document_chunks
            (document_id, chunk_index, content)
            VALUES ($1, $2, $3)`,
            [
                documentId,
                i,
                chunks[i]
            ]
        );
    }
};
module.exports = { chunkText, saveChunks }