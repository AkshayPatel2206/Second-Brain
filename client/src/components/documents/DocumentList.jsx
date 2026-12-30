import { useEffect, useState, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import DocumentPreviewModal from "./DocumentPreviewModal";
import {
    fetchDocuments,
    refreshDocuments,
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
    Folder,
    AlertCircle,
    Pencil,
    StickyNote,
    Eye,
    Sparkles,
} from "lucide-react";

const DocumentList = ({ onEditDocument }) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const { documents, loading, error } = useSelector(
        (state) => state.documents
    );
    const [search, setSearch] = useState("");
    const [selectedCollection, setSelectedCollection] = useState("All");
    const [previewDocumentId, setPreviewDocumentId] = useState(null);

    useEffect(() => {
        dispatch(fetchDocuments());
    }, [dispatch]);

    const hasProcessingDocuments = useMemo(
        () =>
            documents.some(
                (doc) => doc.status?.toUpperCase() === "PROCESSING"
            ),
        [documents]
    );

    useEffect(() => {
        if (!hasProcessingDocuments) return;

        const interval = setInterval(() => {
            dispatch(refreshDocuments(search));
        }, 2500);

        return () => clearInterval(interval);
    }, [dispatch, hasProcessingDocuments, search]);

    const collections = useMemo(() => {
        const unique = [
            ...new Set(
                documents.map((doc) => doc.collection || "General").filter(Boolean)
            ),
        ];
        return ["All", ...unique];
    }, [documents]);

    const activeCollection = collections.includes(selectedCollection)
        ? selectedCollection
        : "All";

    const filteredDocuments = useMemo(() => {
        if (activeCollection === "All") return documents;
        return documents.filter(
            (doc) => (doc.collection || "General") === activeCollection
        );
    }, [documents, activeCollection]);

    const handleSearch = (e) => {
        const value = e.target.value;
        setSearch(value);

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
        setPreviewDocumentId(id);
    };

    const getFileTypeLabel = (doc) => {
        if (doc.source_type === "note") return "NOTE";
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

    const getFileTypeClass = (doc) => {
        if (doc.source_type === "note") return "note";
        const type = doc.file_type;
        if (!type) return "default";
        const t = type.toLowerCase();
        if (t.includes("pdf")) return "pdf";
        if (t.includes("text") || t.includes("txt") || t.includes("markdown")) return "txt";
        if (t.includes("doc") || t.includes("word")) return "docx";
        return "default";
    };

    const getFileIcon = (doc) => {
        if (doc.source_type === "note") return <StickyNote />;
        const cls = getFileTypeClass(doc);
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
                        placeholder="Search documents and notes..."
                        value={search}
                        onChange={handleSearch}
                    />
                </div>
                <div className="docs-count">
                    <span>{filteredDocuments.length}</span>{" "}
                    {filteredDocuments.length === 1 ? "item" : "items"}
                </div>
            </div>

            {/* Collection Filter Chips */}
            {collections.length > 1 && (
                <div className="docs-collection-filters">
                    {collections.map((col) => (
                        <button
                            key={col}
                            type="button"
                            className={`collection-chip ${activeCollection === col ? "active" : ""}`}
                            onClick={() => setSelectedCollection(col)}
                        >
                            {col !== "All" && <Folder size={13} />}
                            <span>{col}</span>
                        </button>
                    ))}
                </div>
            )}

            {/* Document grid or empty */}
            {filteredDocuments.length === 0 ? (
                <div className="docs-empty">
                    <div className="docs-empty-icon">
                        <FolderOpen />
                    </div>
                    <h3>
                        {activeCollection === "All"
                            ? "No documents yet"
                            : `No items in "${activeCollection}"`}
                    </h3>
                    <p>Upload a file or create a quick note above to get started</p>
                </div>
            ) : (
                <div className="docs-grid">
                    {filteredDocuments.map((doc, index) => (
                        <div
                            className="doc-card"
                            key={doc.id}
                            style={{ animationDelay: `${index * 0.05}s` }}
                        >
                            <div className="doc-card-header">
                                <div
                                    className={`doc-card-icon ${getFileTypeClass(doc)}`}
                                >
                                    {getFileIcon(doc)}
                                </div>
                                <div className="doc-card-actions">
                                    <button
                                        className="btn-ask-ai"
                                        onClick={() => navigate(`/chat?docId=${doc.id}`)}
                                        title="Ask AI about this document"
                                    >
                                        <Sparkles />
                                    </button>
                                    {onEditDocument && (
                                        <button
                                            className="btn-edit"
                                            onClick={() => onEditDocument(doc)}
                                            title={
                                                doc.source_type === "note"
                                                    ? "Edit note"
                                                    : "Edit title & collection"
                                            }
                                        >
                                            <Pencil />
                                        </button>
                                    )}
                                    <button
                                        className="btn-view"
                                        onClick={() => handleViewDocument(doc.id)}
                                        title="Preview document"
                                    >
                                        <Eye />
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
                                {doc.collection && (
                                    <span className="doc-meta-tag doc-collection-tag">
                                        <Folder />
                                        {doc.collection}
                                    </span>
                                )}
                                <span className="doc-meta-tag">
                                    <HardDrive />
                                    {formatSize(doc.file_size)}
                                </span>
                                {doc.status && (
                                    <span
                                        className={`doc-status ${getStatusClass(doc.status)}`}
                                        title={
                                            doc.status.toUpperCase() === "FAILED" && doc.error_message
                                                ? doc.error_message
                                                : undefined
                                        }
                                    >
                                        <span className="doc-status-dot" />
                                        {doc.status.toUpperCase() === "PROCESSING" &&
                                        doc.total_chunks > 0
                                            ? `PROCESSING (${doc.processed_chunks || 0}/${doc.total_chunks})`
                                            : doc.status}
                                    </span>
                                )}
                            </div>

                            {doc.status?.toUpperCase() === "PROCESSING" &&
                                doc.total_chunks > 0 && (
                                    <div className="doc-progress-wrap">
                                        <div className="doc-progress-bar">
                                            <div
                                                className="doc-progress-fill"
                                                style={{
                                                    width: `${Math.min(
                                                        100,
                                                        Math.round(
                                                            ((doc.processed_chunks || 0) /
                                                                doc.total_chunks) *
                                                                100
                                                        )
                                                    )}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                )}

                            {doc.status?.toUpperCase() === "FAILED" &&
                                doc.error_message && (
                                    <p className="doc-error-hint" title={doc.error_message}>
                                        {doc.error_message}
                                    </p>
                                )}
                        </div>
                    ))}
                </div>
            )}

            {previewDocumentId && (
                <DocumentPreviewModal
                    documentId={previewDocumentId}
                    onClose={() => setPreviewDocumentId(null)}
                />
            )}
        </div>
    );
};

export default DocumentList;
