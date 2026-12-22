import { useDispatch, useSelector } from "react-redux";
import { useNavigate, Link } from "react-router-dom";
import { logoutUser } from "../features/auth/authSlice";
import DocumentUpload from "../components/documents/DocumentUpload";
import DocumentList from "../components/documents/DocumentList";
import { Brain, LogOut, Sparkles, Search } from "lucide-react";
import "./Documents.css";

const DocumentsPage = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);

    const handleLogout = async () => {
        await dispatch(logoutUser());
        navigate("/login");
    };

    // Get initials for avatar
    const getInitials = (name) => {
        if (!name) return "?";
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .toUpperCase()
            .slice(0, 2);
    };

    return (
        <div className="docs-page">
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
                    <Link to="/search" className="btn-search-nav">
                        <Search />
                        Semantic Search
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
            <main className="docs-content">
                <div className="docs-header">
                    <h1>My Documents</h1>
                    <p>
                        Upload, search, and manage your knowledge base
                    </p>
                </div>

                <DocumentUpload />
                <DocumentList />
            </main>
        </div>
    );
};

export default DocumentsPage;