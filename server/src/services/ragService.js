
const { semanticSearch } = require("./semanticSearchService");
const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});

const sleep = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));


const generateAnswer = async (question, userId) => {

    // 1. Retrieve relevant chunks from this user's documents
    const chunks = await semanticSearch(question, userId);

    if (!chunks.length) {
        return {
            answer: "I couldn't find relevant information in your uploaded documents.",
            sources: [],
        };
    }

    // 2. Prepare context
    const context = chunks
        .map((chunk, index) =>
            `Source ${index + 1}: ${chunk.title}\n${chunk.content}`
        )
        .join("\n\n");

    // 3. Generate answer with retry mechanism
    const maxAttempts = 3;
    let answer;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            const response = await ai.models.generateContent({
                model: "gemini-3.5-flash-lite",
                contents: `You are a helpful assistant for a document question-answering application.

Answer the user's question using the context provided below.

Rules:

Use the provided context as the primary source.

Do not invent facts that are not supported by the context.

If the context does not contain enough information, clearly say so.

Give a clear, easy-to-understand answer.

Cite sources using [1], [2], etc., corresponding to the source numbers below.

Context:
${context}

User question:
${question}
`,
            });

            answer = response.text;
            break;


        } catch (error) {
            const status = Number(error.status);

            // Gemini server errors
            const retryableErrors = [429, 500, 502, 503, 504];

            // Network errors and timeouts
            const networkError =
                error.name === "TypeError" &&
                (
                    error.message === "fetch failed" ||
                    error.cause?.code === "UND_ERR_HEADERS_TIMEOUT" ||
                    error.cause?.code === "UND_ERR_CONNECT_TIMEOUT" ||
                    error.cause?.code === "UND_ERR_SOCKET"
                );

            const shouldRetry =
                retryableErrors.includes(status) || networkError;

            if (!shouldRetry || attempt === maxAttempts) {
                console.error("Gemini API failed:", error);
                throw error;
            }

            const delay = 1000 * Math.pow(2, attempt - 1);

            console.log(
                `Gemini failed. Attempt ${attempt}/${maxAttempts}. Retrying in ${delay / 1000}s...`
            );

            await sleep(delay);
        }

    }

    // 4. Return answer and sources
    return {
        answer: answer || "I couldn't generate an answer.",
        sources: chunks.map((chunk, index) => ({
            number: index + 1,
            documentId: chunk.document_id,
            title: chunk.title,
            chunkIndex: chunk.chunk_index,
            similarity: chunk.similarity,
            content: chunk.content,
        })),
    };
};

module.exports = { generateAnswer };
