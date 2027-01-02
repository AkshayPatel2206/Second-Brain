import { useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, Link } from "react-router-dom";
import { logoutUser } from "../features/auth/authSlice";
import DocumentUpload from "../components/documents/DocumentUpload";
import DocumentList from "../components/documents/DocumentList";
import NoteEditorModal from "../components/documents/NoteEditorModal";
import AnalyticsStatsBar from "../components/documents/AnalyticsStatsBar";
import { Brain, LogOut, Sparkles, Search, Plus } from "lucide-react";
import "./Documents.css";

const DocumentsPage = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { user } = useSelector((state) => state.auth);
    const { documents } = useSelector((state) => state.documents);

    const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
    const [editingDoc, setEditingDoc] = useState(null);

    const existingCollections = useMemo(() => {
        return [
            ...new Set(documents.map((d) => d.collection).filter(Boolean)),
        ];
    }, [documents]);

    const handleLogout = async () => {
        await dispatch(logoutUser());
        navigate("/login");
    };

    const handleOpenNewNote = () => {
        setEditingDoc(null);
        setIsNoteModalOpen(true);
    };

    const handleEditDocument = (doc) => {
        setEditingDoc(doc);
        setIsNoteModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsNoteModalOpen(false);
        setEditingDoc(null);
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
                <div className="docs-header docs-header-row">
                    <div>
                        <h1>My Documents</h1>
                        <p>
                            Upload files, write Markdown notes, and organize your knowledge base
                        </p>
                    </div>
                    <button
                        type="button"
                        className="btn-new-note"
                        onClick={handleOpenNewNote}
                    >
                        <Plus />
                        New Note
                    </button>
                </div>

                <AnalyticsStatsBar />
                <DocumentUpload />
                <DocumentList onEditDocument={handleEditDocument} />
            </main>

            {isNoteModalOpen && (
                <NoteEditorModal
                    initialDoc={editingDoc}
                    existingCollections={existingCollections}
                    onClose={handleCloseModal}
                />
            )}
        </div>
    );
};

export default DocumentsPage;
