const { GoogleGenAI } = require("@google/genai")

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const sleep = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));

const isRetryableError = (error) => {
    const status = Number(error.status);

    const retryableErrors = [429, 500, 502, 503, 504];

    const networkError =
        error.name === "TypeError" &&
        (
            error.message === "fetch failed" ||
            error.cause?.code?.startsWith("UND_ERR_") ||
            error.cause?.code === "ECONNRESET" ||
            error.cause?.code === "ETIMEDOUT"
        );

    return retryableErrors.includes(status) || networkError;
};

const generateEmbedding = async (text) => {
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const result = await ai.models.embedContent({
                model: "gemini-embedding-2",
                contents: text,
                config: {
                    outputDimensionality: 768,
                }
            });
            return result.embeddings[0].values;
        } catch (error) {
            const shouldRetry = isRetryableError(error);

            if (!shouldRetry || attempt === MAX_ATTEMPTS) {
                console.error("Embedding API failed:", error);
                throw error;
            }

            const delay = 1000 * Math.pow(2, attempt - 1);

            console.log(
                `Embedding failed. Attempt ${attempt}/${MAX_ATTEMPTS}. Retrying in ${delay / 1000}s...`
            );

            await sleep(delay);
        }
    }
}
const saveChunkEmbedding = async (chunkId, embedding) => {
    const { pool } = require("../config/db");

    await pool.query(
        `UPDATE document_chunks
         SET embedding = $1
         WHERE id = $2`,
        [JSON.stringify(embedding), chunkId]
    );
};
module.exports = { generateEmbedding, saveChunkEmbedding }