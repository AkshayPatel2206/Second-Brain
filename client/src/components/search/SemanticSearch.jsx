import { useState } from "react";
import axios from "axios";

const SemanticSearch = () => {
    const [question, setQuestion] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [searched, setSearched] = useState(false);

    const handleSearch = async (e) => {
        e.preventDefault();

        if (!question.trim()) return;

        setSearched(true);

        try {
            setLoading(true);
            setError("");
            setResults([]);

            const response = await axios.post(
                "http://localhost:4000/api/search/semantic",
                { question: question.trim() },
                { withCredentials: true }
            );

            console.log("API response:", response.data);
            setResults(response.data.results || []);
        } catch (err) {
            console.error("Search error:", err);
            console.error("Error response:", err.response?.data);

            setError(
                err.response?.data?.message ||
                err.message ||
                "Failed to search documents"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-6">
            <h1 className="text-2xl font-bold mb-2">
                Semantic Search
            </h1>

            <p className="text-gray-500 mb-6">
                Ask a question and find relevant information
                from your uploaded documents.
            </p>

            <form onSubmit={handleSearch} className="flex gap-3 mb-6">
                <input
                    type="text"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    placeholder="Ask about your documents..."
                    className="flex-1 border rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
                />

                <button
                    type="submit"
                    disabled={loading || !question.trim()}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50"
                >
                    {loading ? "Searching..." : "Search"}
                </button>
            </form>

            {error && (
                <p className="text-red-600 mb-4">{error}</p>
            )}

            {results.length > 0 && (
                <div className="space-y-4">
                    <h2 className="text-lg font-semibold">
                        Search Results ({results.length})
                    </h2>

                    {results.map((result) => (
                        <div
                            key={result.id}
                            className="border rounded-lg p-4"
                        >
                            <div className="flex justify-between gap-4 mb-2">
                                <h3 className="font-semibold">
                                    {result.title}
                                </h3>

                                <span className="text-sm text-green-700 whitespace-nowrap">
                                    {(result.similarity * 100).toFixed(1)}% similarity
                                </span>
                            </div>

                            <p className="text-sm text-gray-500 mb-2">
                                Chunk {result.chunk_index}
                            </p>

                            <p className="whitespace-pre-wrap text-gray-700">
                                {result.content}
                            </p>
                        </div>
                    ))}
                </div>
            )}

            {searched && !loading && !error && results.length === 0 && (
                <p className="text-gray-500">
                    No matching documents found.
                </p>
            )}
        </div>
    );
};

export default SemanticSearch;