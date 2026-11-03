const { semanticSearch } = require("../services/semanticSearchService");

const searchDocuments = async (req, res) => {
    try {
        const { question } = req.body;

        if (!question || !question.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required",
            });
        }

        console.log("Authenticated user:", req.user);
        console.log("User ID:", req.user.id);
        const results = await semanticSearch(
            question.trim(),
            req.user.id
        );

        return res.status(200).json({
            success: true,
            question: question.trim(),
            count: results.length,
            results,
        });
    } catch (error) {
        console.error("Semantic search error:", error);

        return res.status(500).json({
            success: false,
            message: "Semantic search failed",
        });
    }
};

module.exports = { searchDocuments };