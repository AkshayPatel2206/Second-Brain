import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createNote, updateDocument } from "../../features/documents/documentSlice";
import { X, FileEdit, Folder, AlertCircle, Save } from "lucide-react";

const NoteEditorModal = ({ initialDoc = null, existingCollections = [], onClose }) => {
    const dispatch = useDispatch();
    const { savingNote } = useSelector((state) => state.documents);

    const isEditing = Boolean(initialDoc);
    const isNote = !initialDoc || initialDoc.source_type === "note";

    const [title, setTitle] = useState(initialDoc?.title || "");
    const [collection, setCollection] = useState(initialDoc?.collection || "General");
    const [content, setContent] = useState(initialDoc?.content || "");
    const [localError, setLocalError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLocalError("");

        const trimmedTitle = title.trim();
        const trimmedCollection = collection.trim() || "General";

        if (!trimmedTitle) {
            setLocalError("Title is required.");
            return;
        }

        if (isNote && !content.trim()) {
            setLocalError("Note content cannot be empty.");
            return;
        }

        try {
            if (isEditing) {
                await dispatch(
                    updateDocument({
                        id: initialDoc.id,
                        title: trimmedTitle,
                        collection: trimmedCollection,
                        ...(isNote ? { content: content.trim() } : {}),
                    })
                ).unwrap();
            } else {
                await dispatch(
                    createNote({
                        title: trimmedTitle,
                        collection: trimmedCollection,
                        content: content.trim(),
                    })
                ).unwrap();
            }
            onClose();
        } catch (err) {
            setLocalError(err || "Failed to save.");
        }
    };

    const collectionSuggestions = [
        ...new Set(["General", ...existingCollections].filter(Boolean)),
    ];

    return (
        <div className="note-modal-backdrop" onClick={onClose}>
            <div
                className="note-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="note-modal-title"
            >
                <div className="note-modal-header">
                    <div className="note-modal-title-group">
                        <FileEdit />
                        <h2 id="note-modal-title">
                            {isEditing
                                ? isNote
                                    ? "Edit Quick Note"
                                    : "Edit Document Details"
                                : "New Quick Note"}
                        </h2>
                    </div>
                    <button
                        type="button"
                        className="note-modal-close"
                        onClick={onClose}
                        disabled={savingNote}
                        aria-label="Close modal"
                    >
                        <X />
                    </button>
                </div>

                <form className="note-modal-form" onSubmit={handleSubmit}>
                    {localError && (
                        <div className="note-modal-error">
                            <AlertCircle />
                            <span>{localError}</span>
                        </div>
                    )}

                    <div className="note-modal-row">
                        <div className="note-field">
                            <label htmlFor="note-title">Title</label>
                            <input
                                id="note-title"
                                type="text"
                                placeholder="e.g. Lecture 4 Summary"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                disabled={savingNote}
                                autoFocus
                            />
                        </div>

                        <div className="note-field note-field-collection">
                            <label htmlFor="note-collection">
                                <Folder size={13} />
                                Collection
                            </label>
                            <input
                                id="note-collection"
                                type="text"
                                list="collection-suggestions"
                                placeholder="General"
                                value={collection}
                                onChange={(e) => setCollection(e.target.value)}
                                disabled={savingNote}
                            />
                            <datalist id="collection-suggestions">
                                {collectionSuggestions.map((col) => (
                                    <option key={col} value={col} />
                                ))}
                            </datalist>
                        </div>
                    </div>

                    {isNote && (
                        <div className="note-field">
                            <label htmlFor="note-content">
                                Markdown Content
                            </label>
                            <textarea
                                id="note-content"
                                rows={10}
                                placeholder="Write your notes in Markdown... They will be automatically chunked and indexed for AI chat and semantic search."
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                disabled={savingNote}
                            />
                        </div>
                    )}

                    <div className="note-modal-footer">
                        <button
                            type="button"
                            className="btn-note-cancel"
                            onClick={onClose}
                            disabled={savingNote}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn-note-save"
                            disabled={savingNote}
                        >
                            {savingNote ? (
                                <>
                                    <span className="btn-spinner" />
                                    {isNote ? "Indexing Note..." : "Saving..."}
                                </>
                            ) : (
                                <>
                                    <Save />
                                    {isEditing ? "Save Changes" : "Save & Index Note"}
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default NoteEditorModal;
