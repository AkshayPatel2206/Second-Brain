import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
    X,
    FileText,
    Eye,
    LoaderCircle,
    AlertCircle,
    ExternalLink,
} from "lucide-react";
import axiosInstance, { API_BASE_URL } from "../../api/axios";
import "./DocumentPreviewModal.css";

const DocumentPreviewModal = ({
    documentId,
    highlightText = "",
    onClose,
}) => {
    const [doc, setDoc] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [showExtractedText, setShowExtractedText] = useState(
        Boolean(highlightText)
    );

    const contentRef = useRef(null);

    useEffect(() => {
        if (!documentId) return;

        const controller = new AbortController();

        const fetchDocumentDetails = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await axiosInstance.get(
                    `/documents/${documentId}/details`,
                    { signal: controller.signal }
                );

                setDoc(response.data.document);
            } catch (err) {
                if (err.code === "ERR_CANCELED") return;

                setError(
                    err.response?.data?.message ||
                        "Failed to load document"
                );
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        };

        fetchDocumentDetails();

        return () => controller.abort();
    }, [documentId]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === "Escape") onClose?.();
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [onClose]);

    const isPdf = doc?.file_type === "application/pdf";

    useEffect(() => {
        if (!highlightText || !contentRef.current) return;

        const timer = setTimeout(() => {
            const highlightedEl = contentRef.current?.querySelector(
                ".document-highlight"
            );

            highlightedEl?.scrollIntoView({
                behavior: "smooth",
                block: "center",
            });
        }, 150);

        return () => clearTimeout(timer);
    }, [doc, highlightText, showExtractedText]);

    const renderHighlightedText = (content) => {
        if (!highlightText || !content) return content;

        const normalizedContent = content.toLowerCase();
        const trimmedHighlight = highlightText.trim();
        const normalizedHighlight = trimmedHighlight.toLowerCase();

        if (!normalizedHighlight) return content;

        let index = normalizedContent.indexOf(normalizedHighlight);
        let matchLength = trimmedHighlight.length;

        // Fallback: chunk text may include overlap prefix, so match its core slice
        if (index === -1 && normalizedHighlight.length > 80) {
            const snippet = normalizedHighlight.slice(0, 80);
            index = normalizedContent.indexOf(snippet);
            matchLength = Math.min(trimmedHighlight.length, 240);
        }

        if (index === -1) return content;

        return (
            <>
                {content.slice(0, index)}
                <mark className="document-highlight">
                    {content.slice(index, index + matchLength)}
                </mark>
                {content.slice(index + matchLength)}
            </>
        );
    };

    const renderContent = () => {
        if (!doc?.content) {
            return <p>No extracted text available.</p>;
        }

        if (
            doc.file_type === "text/markdown" ||
            doc.source_type === "note"
        ) {
            return (
                <div className="document-markdown">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {doc.content}
                    </ReactMarkdown>
                </div>
            );
        }

        return (
            <pre className="document-plain-text">
                {renderHighlightedText(doc.content)}
            </pre>
        );
    };

    if (!documentId) return null;

    return (
        <div className="document-preview-overlay" onClick={onClose}>
            <div
                className="document-preview-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="document-preview-heading"
            >
                <div className="document-preview-header">
                    <div className="document-preview-title">
                        <div className="document-preview-icon">
                            <FileText size={20} />
                        </div>
                        <div className="document-preview-title-text">
                            <h2 id="document-preview-heading">
                                {doc?.title || "Document Preview"}
                            </h2>
                            <span>
                                {doc?.filename}
                                {doc?.collection ? ` • ${doc.collection}` : ""}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="document-preview-close"
                        aria-label="Close preview"
                    >
                        <X size={18} />
                    </button>
                </div>

                {(isPdf || doc) && (
                    <div className="document-preview-toolbar">
                        {isPdf && (
                            <button
                                type="button"
                                className="document-text-toggle"
                                onClick={() =>
                                    setShowExtractedText((prev) => !prev)
                                }
                            >
                                <Eye size={15} />
                                {showExtractedText
                                    ? "View Original PDF"
                                    : "View Extracted Text"}
                            </button>
                        )}

                        {doc?.source_type !== "note" && (
                            <a
                                href={`${API_BASE_URL}/documents/${documentId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="document-open-tab"
                            >
                                <ExternalLink size={14} />
                                Open in New Tab
                            </a>
                        )}
                    </div>
                )}

                <div className="document-preview-body" ref={contentRef}>
                    {loading ? (
                        <div className="document-preview-loading">
                            <LoaderCircle className="spin" size={24} />
                            <p>Loading document...</p>
                        </div>
                    ) : error ? (
                        <div className="document-preview-error">
                            <AlertCircle size={20} />
                            <p>{error}</p>
                        </div>
                    ) : isPdf && !showExtractedText ? (
                        <iframe
                            src={`${API_BASE_URL}/documents/${documentId}`}
                            title={doc.title}
                            className="document-pdf-frame"
                        />
                    ) : (
                        <div className="document-preview-content">
                            {renderContent()}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default DocumentPreviewModal;
