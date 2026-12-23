
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { pool } = require("../src/config/db");
const { semanticSearch } = require("../src/services/semanticSearchService");

const testSemanticSearch = async () => {
    try {
        const question = "What is Blended approach?";

        console.log("Question:", question);
        console.log("\nRunning Hybrid Search (Vector + Keyword + RRF)...");

        const results = await semanticSearch(question, 1, {
            limit: 6,
            minSimilarity: 0.35
        });

        console.log("\nTop matching chunks:");

        if (results.length === 0) {
            console.log("No matching chunks found.");
            return;
        }

        results.forEach((row, index) => {
            console.log(`\nResult ${index + 1}`);
            console.log("Chunk ID:", row.id);
            console.log("Document:", row.title);
            console.log("Chunk index:", row.chunk_index);
            console.log("Distance:", row.distance !== null
                ? Number(row.distance).toFixed(4)
                : "Not available (keyword-only match)");
            console.log("Similarity:", row.similarity !== null
                ? Number(row.similarity).toFixed(4)
                : "Not available (keyword-only match)");
            console.log("RRF Score:", Number(row.rrf_score).toFixed(6));
            console.log("Content:", row.content.slice(0, 300));
        });

    } catch (error) {
        console.error("Hybrid search failed:", error);
    } finally {
        await pool.end();
    }
};

testSemanticSearch();
