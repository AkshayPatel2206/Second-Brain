import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
    fetchDocuments,
    deleteDocument,
    searchDocuments,
} from "../../features/documents/documentSlice";
import {
    Search,
    FileText,
    File,
    Trash2,
    HardDrive,
    Tag,
    FolderOpen,
    AlertCircle,
    ExternalLink,
} from "lucide-react";
import { API_BASE_URL } from "../../api/axios";

const DocumentList = () => {
    const dispatch = useDispatch();
    const { documents, loading, error } = useSelector(
        (state) => state.documents
    );
    const [search, setSearch] = useState("");

    useEffect(() => {
        dispatch(fetchDocuments());
    }, [dispatch]);

    const handleSearch = (e) => {
        const value = e.target.value;
        setSearch(value);

        // Debounced-style: search on type, or fetch all if empty
        if (value.trim() === "") {
            dispatch(fetchDocuments());
        } else {
            dispatch(searchDocuments(value));
        }
    };

    const handleDelete = (id) => {
        dispatch(deleteDocument(id));
    };

    const handleViewDocument = (id) => {
        window.open(`${API_BASE_URL}/documents/${id}`, "_blank", "noopener,noreferrer");
    };

    const getFileTypeLabel = (doc) => {
        if (doc.filename && doc.filename.includes(".")) {
            return doc.filename.split(".").pop().toUpperCase();
        }
        if (!doc.file_type) return "FILE";
        const t = doc.file_type.toLowerCase();
        if (t.includes("pdf")) return "PDF";
        if (t.includes("markdown")) return "MD";
        if (t.includes("text")) return "TXT";
        if (t.includes("wordprocessingml")) return "DOCX";
        return doc.file_type.split("/").pop().toUpperCase();
    };

    const formatSize = (bytes) => {
        if (!bytes) return "—";
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / 1048576).toFixed(1)} MB`;
    };

    const getFileTypeClass = (type) => {
        if (!type) return "default";
        const t = type.toLowerCase();
        if (t.includes("pdf")) return "pdf";
        if (t.includes("text") || t.includes("txt")) return "txt";
        if (t.includes("doc") || t.includes("word")) return "docx";
        return "default";
    };

    const getFileIcon = (type) => {
        const cls = getFileTypeClass(type);
        if (cls === "pdf" || cls === "txt" || cls === "docx") return <FileText />;
        return <File />;
    };

    const getStatusClass = (status) => {
        if (!status) return "";
        const s = status.toLowerCase();
        if (s === "processed" || s === "completed") return "processed";
        if (s === "processing") return "processing";
        if (s === "pending") return "pending";
        if (s === "failed") return "failed";
        return "";
    };

    // Skeleton loading
    if (loading && documents.length === 0) {
        return (
            <div>
                <div className="docs-toolbar">
                    <div className="docs-search">
                        <Search className="docs-search-icon" />
                        <input
                            type="text"
                            placeholder="Search documents..."
                            disabled
                        />
                    </div>
                </div>
                <div className="docs-loading">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                        <div className="doc-skeleton" key={i}>
                            <div className="doc-skeleton-icon" />
                            <div className="doc-skeleton-title" />
                            <div className="doc-skeleton-tags">
                                <div className="doc-skeleton-tag" />
                                <div className="doc-skeleton-tag" />
                                <div className="doc-skeleton-tag" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div>
            {/* Error */}
            {error && (
                <div className="docs-error">
                    <AlertCircle />
                    <span>{error}</span>
                </div>
            )}

            {/* Toolbar */}
            <div className="docs-toolbar">
                <div className="docs-search">
                    <Search className="docs-search-icon" />
                    <input
                        type="text"
                        placeholder="Search documents..."
                        value={search}
                        onChange={handleSearch}
                    />
                </div>
                <div className="docs-count">
                    <span>{documents.length}</span>{" "}
                    {documents.length === 1 ? "document" : "documents"}
                </div>
            </div>

            {/* Document grid or empty */}
            {documents.length === 0 ? (
                <div className="docs-empty">
                    <div className="docs-empty-icon">
                        <FolderOpen />
                    </div>
                    <h3>No documents yet</h3>
                    <p>Upload a file above to get started</p>
                </div>
            ) : (
                <div className="docs-grid">
                    {documents.map((doc, index) => (
                        <div
                            className="doc-card"
                            key={doc.id}
                            style={{ animationDelay: `${index * 0.05}s` }}
                        >
                            <div className="doc-card-header">
                                <div
                                    className={`doc-card-icon ${getFileTypeClass(doc.file_type)}`}
                                >
                                    {getFileIcon(doc.file_type)}
                                </div>
                                <div className="doc-card-actions">
                                    <button
                                        className="btn-view"
                                        onClick={() => handleViewDocument(doc.id)}
                                        title="View document"
                                    >
                                        <ExternalLink />
                                    </button>
                                    <button
                                        className="btn-delete"
                                        onClick={() => handleDelete(doc.id)}
                                        disabled={loading}
                                        title="Delete document"
                                    >
                                        <Trash2 />
                                    </button>
                                </div>
                            </div>

                            <h3 className="doc-card-title">
                                {doc.title || doc.filename}
                            </h3>

                            <div className="doc-card-meta">
                                {(doc.file_type || doc.filename) && (
                                    <span className="doc-meta-tag">
                                        <Tag />
                                        {getFileTypeLabel(doc)}
                                    </span>
                                )}
                                <span className="doc-meta-tag">
                                    <HardDrive />
                                    {formatSize(doc.file_size)}
                                </span>
                                {doc.status && (
                                    <span
                                        className={`doc-status ${getStatusClass(doc.status)}`}
                                    >
                                        <span className="doc-status-dot" />
                                        {doc.status}
                                    </span>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default DocumentList;