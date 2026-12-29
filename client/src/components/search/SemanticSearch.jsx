import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import axiosInstance, { API_BASE_URL } from "../../api/axios";
import { logoutUser } from "../../features/auth/authSlice";
import {
    Brain,
    Search,
    Sparkles,
    ArrowLeft,
    LogOut,
    FileText,
    AlertCircle,
    ExternalLink,
} from "lucide-react";
import "./SemanticSearch.css";

const SemanticSearch = () => {
    const [question, setQuestion] = useState("");
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [searched, setSearched] = useState(false);

    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    const getInitials = (name) => {
        if (!name) return "?";
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
    };

    const handleLogout = async () => {
        await dispatch(logoutUser());
        navigate("/login");
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        const trimmed = question.trim();
        if (!trimmed || loading) return;

        setSearched(true);

        try {
            setLoading(true);
            setError("");
            setResults([]);

            const response = await axiosInstance.post("/search/semantic", {
                question: trimmed,
            });

            setResults(response.data.results || []);
        } catch (err) {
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
        <div className="search-page">
            {/* Navbar */}
            <nav className="docs-navbar">
                <div className="docs-navbar-brand">
                    <div className="docs-navbar-logo">
                        <Brain />
                    </div>
                    <span className="docs-navbar-title">Second Brain</span>
                </div>

                <div className="docs-navbar-actions">
                    {user && (
                        <div className="docs-navbar-user">
                            <div className="docs-navbar-avatar">
                                {getInitials(user.name)}
                            </div>
                            <span>{user.name}</span>
                        </div>
                    )}
                    <Link to="/documents" className="btn-search-nav">
                        <ArrowLeft />
                        Documents
                    </Link>
                    <Link to="/chat" className="btn-chat-nav">
                        <Sparkles />
                        AI Chat
                    </Link>
                    <button className="btn-logout" onClick={handleLogout}>
                        <LogOut />
                        Logout
                    </button>
                </div>
            </nav>

            {/* Content */}
            <main className="search-content">
                <div className="search-header">
                    <h1>Semantic Search</h1>
                    <p>
                        Search by meaning across your uploaded documents using
                        vector similarity.
                    </p>
                </div>

                <form onSubmit={handleSearch} className="semantic-search-form">
                    <div className="semantic-input-wrapper">
                        <Search className="semantic-input-icon" />
                        <input
                            type="text"
                            value={question}
                            onChange={(e) => setQuestion(e.target.value)}
                            placeholder="Ask a question or describe a concept..."
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading || !question.trim()}
                        className="semantic-submit-btn"
                    >
                        {loading ? (
                            <>
                                <span className="btn-spinner" />
                                Searching...
                            </>
                        ) : (
                            <>
                                <Search />
                                Search
                            </>
                        )}
                    </button>
                </form>

                {error && (
                    <div className="search-error">
                        <AlertCircle />
                        <span>{error}</span>
                    </div>
                )}

                {results.length > 0 && (
                    <div className="search-results-section">
                        <div className="search-results-header">
                            <h2>Top Matches</h2>
                            <span className="search-results-count">
                                {results.length}{" "}
                                {results.length === 1 ? "chunk" : "chunks"}
                            </span>
                        </div>

                        <div className="search-results-list">
                            {results.map((result, idx) => (
                                <article
                                    key={result.id}
                                    className="search-result-card"
                                    style={{ animationDelay: `${idx * 0.05}s` }}
                                >
                                    <div className="search-result-top">
                                        <div className="search-result-title-group">
                                            <FileText className="search-result-doc-icon" />
                                            <div>
                                                <h3>{result.title}</h3>
                                                <span className="search-result-chunk">
                                                    Chunk #{result.chunk_index}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="search-result-actions">
                                            <span
                                                className={`search-similarity-badge ${result.similarity == null ? "keyword" : ""}`}
                                            >
                                                {result.similarity != null
                                                    ? `${(result.similarity * 100).toFixed(1)}% match`
                                                    : "Keyword match"}
                                            </span>
                                            {result.document_id && (
                                                <a
                                                    href={`${API_BASE_URL}/documents/${result.document_id}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="search-open-doc"
                                                    title="Open original document"
                                                >
                                                    <ExternalLink />
                                                    Open
                                                </a>
                                            )}
                                        </div>
                                    </div>

                                    <p className="search-result-snippet">
                                        {result.content}
                                    </p>
                                </article>
                            ))}
                        </div>
                    </div>
                )}

                {searched && !loading && !error && results.length === 0 && (
                    <div className="search-empty">
                        <Search />
                        <h3>No matching chunks found</h3>
                        <p>
                            Try rephrasing your query or uploading more
                            documents first.
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
};

export default SemanticSearch;
