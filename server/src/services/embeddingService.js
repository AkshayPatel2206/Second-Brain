const { GoogleGenAI } = require("@google/genai")

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
});

const generateEmbedding = async (text) => {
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
        console.log("Failed to generate embedding", error);
        throw new Error("Failed to generate embedding")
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