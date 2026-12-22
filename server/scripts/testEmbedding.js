const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });
const { generateEmbedding } = require("../src/services/embeddingService");

const test = async () => {
    const text = "PostgreSQL is a relational database.";

    const embedding = await generateEmbedding(text);

    console.log("Embedding length:", embedding.length);
    console.log("Embedding sample:", embedding.slice(0, 10));
};

test();
