import { useState, useRef, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { uploadDocument, fetchDocuments } from "../../features/documents/documentSlice";
import {
    UploadCloud,
    FileText,
    X,
    CheckCircle,
    AlertCircle,
    Folder,
} from "lucide-react";

const DocumentUpload = () => {
    const dispatch = useDispatch();
    const { loading, documents } = useSelector((state) => state.documents);
    const fileInputRef = useRef(null);

    const [file, setFile] = useState(null);
    const [collection, setCollection] = useState("General");
    const [message, setMessage] = useState({ text: "", type: "" });
    const [dragOver, setDragOver] = useState(false);

    const collectionSuggestions = useMemo(() => {
        return [
            ...new Set([
                "General",
                ...documents.map((d) => d.collection).filter(Boolean),
            ]),
        ];
    }, [documents]);

    const handleFileChange = (e) => {
        const selected = e.target.files[0];
        if (selected) {
            setFile(selected);
            setMessage({ text: "", type: "" });
        }
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setDragOver(true);
    };

    const handleDragLeave = () => setDragOver(false);

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        const dropped = e.dataTransfer.files[0];
        if (dropped) {
            setFile(dropped);
            setMessage({ text: "", type: "" });
        }
    };

    const handleUpload = async (e) => {
        e.preventDefault();

        if (!file) {
            setMessage({ text: "Please select a file", type: "error" });
            return;
        }

        try {
            await dispatch(
                uploadDocument({
                    file,
                    collection: collection.trim() || "General",
                })
            ).unwrap();
            setMessage({
                text: "Document uploaded successfully!",
                type: "success",
            });
            setFile(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
            dispatch(fetchDocuments());
        } catch (err) {
            setMessage({ text: err || "Upload failed", type: "error" });
        }
    };

    const formatSize = (bytes) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / 1048576).toFixed(1)} MB`;
    };

    const clearFile = () => {
        setFile(null);
        setMessage({ text: "", type: "" });
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    return (
        <div className="upload-section">
            <form onSubmit={handleUpload}>
                {/* Dropzone */}
                <div
                    className={`upload-dropzone ${dragOver ? "drag-over" : ""}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.txt,.md,.docx"
                        onChange={handleFileChange}
                    />
                    <div className="upload-dropzone-icon">
                        <UploadCloud />
                    </div>
                    <h3>
                        Drop your file here, or{" "}
                        <span className="browse-link">browse</span>
                    </h3>
                    <p>Supports PDF, TXT, MD, and DOCX files</p>
                </div>

                {/* Selected file */}
                {file && (
                    <div className="upload-file-preview">
                        <div className="upload-file-info">
                            <div className="upload-file-icon">
                                <FileText />
                            </div>
                            <div>
                                <div className="upload-file-name">
                                    {file.name}
                                </div>
                                <div className="upload-file-size">
                                    {formatSize(file.size)}
                                </div>
                            </div>
                        </div>
                        <div className="upload-actions">
                            <div className="upload-collection-field">
                                <Folder size={14} />
                                <input
                                    type="text"
                                    list="upload-collections-list"
                                    value={collection}
                                    onChange={(e) => setCollection(e.target.value)}
                                    placeholder="Collection"
                                    aria-label="Collection"
                                />
                                <datalist id="upload-collections-list">
                                    {collectionSuggestions.map((col) => (
                                        <option key={col} value={col} />
                                    ))}
                                </datalist>
                            </div>
                            <button
                                type="submit"
                                className="btn-upload"
                                disabled={loading}
                            >
                                {loading ? (
                                    <>
                                        <span className="btn-spinner" />
                                        Uploading…
                                    </>
                                ) : (
                                    <>
                                        <UploadCloud />
                                        Upload
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                className="btn-cancel-file"
                                onClick={clearFile}
                            >
                                <X />
                            </button>
                        </div>
                    </div>
                )}
            </form>

            {/* Status message */}
            {message.text && (
                <div className={`upload-message ${message.type}`}>
                    {message.type === "success" ? (
                        <CheckCircle />
                    ) : (
                        <AlertCircle />
                    )}
                    <span>{message.text}</span>
                </div>
            )}
        </div>
    );
};

export default DocumentUpload;
