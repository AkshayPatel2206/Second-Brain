import { useState, useRef, useEffect, useMemo } from "react";
import { useSelector, useDispatch } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { logoutUser } from "../features/auth/authSlice";
import { API_BASE_URL } from "../api/axios";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import DocumentPreviewModal from "./documents/DocumentPreviewModal";
import {
    fetchConversations,
    fetchConversationById,
    createConversation,
    renameConversation,
    deleteConversation,
    setActiveConversation,
    clearChatError,
    addOptimisticUserMessage,
    startAssistantStream,
    setStreamSources,
    appendStreamToken,
    finishAssistantStream,
    failAssistantStream,
} from "../features/chat/chatSlice";
import { fetchDocuments } from "../features/documents/documentSlice";

import {
    Sparkles,
    Send,
    ArrowLeft,
    BookOpen,
    AlertCircle,
    X,
    MessageSquare,
    FileText,
    HelpCircle,
    Lightbulb,
    LogOut,
    Plus,
    Trash2,
    Pencil,
    Check,
    Copy,
    ChevronDown,
    ChevronUp,
    PanelLeft,
    PanelLeftClose,
    Search,
    Square,
    Filter,
    Folder,
    BookMarked,
    GraduationCap,
    Layers,
} from "lucide-react";
import "./RagChat.css";

const SUGGESTION_PROMPTS = [
    { icon: <HelpCircle />, text: "Summarize my uploaded documents" },
    { icon: <Lightbulb />, text: "What are the key takeaways?" },
    { icon: <FileText />, text: "List the main topics covered" },
    { icon: <MessageSquare />, text: "Explain the core concepts" },
];

const STUDY_TOOLS = [
    {
        label: "Summarize",
        icon: <BookMarked size={12} />,
        prompt: "Provide a structured executive summary with key takeaways and source citations.",
    },
    {
        label: "Quiz",
        icon: <GraduationCap size={12} />,
        prompt: "Generate 5 multiple-choice practice questions from these documents with an answer key at the end.",
    },
    {
        label: "Flashcards",
        icon: <Layers size={12} />,
        prompt: "Create 8 study flashcards in a Markdown table (Question / Term | Answer) based on these sources.",
    },
    {
        label: "Key Concepts",
        icon: <Lightbulb size={12} />,
        prompt: "Extract and explain the core concepts, definitions, and formulas with citations.",
    },
];

function formatRelativeTime(dateString) {
    if (!dateString) return "";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
    });
}

let nextStreamId = 0;
function createStreamId() {
    nextStreamId += 1;
    return `stream-${nextStreamId}`;
}

function parseSseEvent(rawBlock) {
    const lines = rawBlock.split("\n");
    let eventName = "message";
    const dataLines = [];

    for (const line of lines) {
        if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
        }
    }

    if (dataLines.length === 0) return null;

    const rawData = dataLines.join("\n");
    try {
        return { event: eventName, data: JSON.parse(rawData) };
    } catch {
        return { event: eventName, data: rawData };
    }
}

const RagChat = () => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const docIdParam = searchParams.get("docId");

    // Redux auth state
    const { user } = useSelector((state) => state.auth);

    const { documents, loading: documentsLoading } = useSelector(
        (state) => state.documents
    );

    // Redux chat state
    const {
        conversations,
        activeConversationId,
        messages,
        isLoadingConversations,
        isLoadingMessages,
        isSendingMessage,
        error: chatError,
    } = useSelector((state) => state.chat);

    // Local UI state
    const [input, setInput] = useState("");
    const [searchQuery, setSearchQuery] = useState("");
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [editingConvId, setEditingConvId] = useState(null);
    const [editTitle, setEditTitle] = useState("");
    const [copiedMsgId, setCopiedMsgId] = useState(null);
    const [expandedSources, setExpandedSources] = useState({});
    const [previewDocument, setPreviewDocument] = useState(null);
    const [selectedCollection, setSelectedCollection] = useState("");
    const [customDocumentIds, setCustomDocumentIds] = useState(null);
    const [isScopeOpen, setIsScopeOpen] = useState(false);

    const messagesEndRef = useRef(null);
    const textareaRef = useRef(null);
    const abortControllerRef = useRef(null);
    const scopePickerRef = useRef(null);

    useEffect(() => {
        return () => {
            abortControllerRef.current?.abort();
        };
    }, []);

    useEffect(() => {
        dispatch(fetchDocuments());
    }, [dispatch]);

    const selectedDocumentIds = useMemo(() => {
        if (customDocumentIds !== null) return customDocumentIds;
        if (!docIdParam || documents.length === 0) return [];
        const matched = documents.find(
            (d) => String(d.id) === String(docIdParam)
        );
        return matched ? [matched.id] : [];
    }, [customDocumentIds, docIdParam, documents]);

    // Close scope popover when clicking outside
    useEffect(() => {
        if (!isScopeOpen) return;
        const handleClickOutside = (e) => {
            if (
                scopePickerRef.current &&
                !scopePickerRef.current.contains(e.target)
            ) {
                setIsScopeOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, [isScopeOpen]);

    const collections = useMemo(() => {
        return [
            ...new Set(
                documents
                    .map((document) => document.collection)
                    .filter(Boolean)
            ),
        ];
    }, [documents]);

    const visibleScopeDocuments = useMemo(() => {
        if (!selectedCollection) return documents;
        return documents.filter((d) => d.collection === selectedCollection);
    }, [documents, selectedCollection]);

    const scopeLabel = useMemo(() => {
        if (selectedDocumentIds.length === 1) {
            const doc = documents.find((d) => d.id === selectedDocumentIds[0]);
            return doc?.title || doc?.filename || "1 document";
        }
        if (selectedDocumentIds.length > 1) {
            return `${selectedDocumentIds.length} documents`;
        }
        if (selectedCollection) {
            return `Collection: ${selectedCollection}`;
        }
        return "All Documents";
    }, [selectedDocumentIds, selectedCollection, documents]);

    const hasActiveScope =
        Boolean(selectedCollection) || selectedDocumentIds.length > 0;

    const handleSelectCollection = (col) => {
        setSelectedCollection(col);
        if (col) {
            const allowedIds = new Set(
                documents.filter((d) => d.collection === col).map((d) => d.id)
            );
            setCustomDocumentIds(
                selectedDocumentIds.filter((id) => allowedIds.has(id))
            );
        }
    };

    const handleToggleDocument = (docId) => {
        const next = selectedDocumentIds.includes(docId)
            ? selectedDocumentIds.filter((id) => id !== docId)
            : [...selectedDocumentIds, docId];
        setCustomDocumentIds(next);
    };

    const handleClearScope = () => {
        setSelectedCollection("");
        setCustomDocumentIds([]);
    };

    // 1. Fetch conversation history on mount
    useEffect(() => {
        dispatch(fetchConversations()).then((res) => {
            const convs = res.payload;
            if (convs && convs.length > 0) {
                const firstId = convs[0].id;
                dispatch(setActiveConversation(firstId));
                dispatch(fetchConversationById(firstId));
            } else {
                // Auto create initial conversation if user has none
                dispatch(createConversation("New Chat"));
            }
        });
    }, [dispatch]);

    // 3. Auto-scroll to latest message
    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages, isSendingMessage]);

    // 4. Auto-resize textarea
    useEffect(() => {
        const el = textareaRef.current;
        if (el) {
            el.style.height = "auto";
            el.style.height = Math.min(el.scrollHeight, 130) + "px";
        }
    }, [input]);

    // Get active conversation object
    const activeConversation = useMemo(() => {
        return conversations.find((c) => c.id === activeConversationId) || null;
    }, [conversations, activeConversationId]);

    // Filter conversations by search query
    const filteredConversations = useMemo(() => {
        if (!searchQuery.trim()) return conversations;
        const q = searchQuery.toLowerCase();
        return conversations.filter((c) =>
            (c.title || "New Chat").toLowerCase().includes(q)
        );
    }, [conversations, searchQuery]);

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

    // Switch conversation
    const handleSelectConversation = (id) => {
        if (id === activeConversationId) return;
        dispatch(setActiveConversation(id));
        dispatch(fetchConversationById(id));
        if (window.innerWidth < 768) {
            setIsSidebarOpen(false);
        }
    };

    // Create new conversation
    const handleNewChat = async () => {
        // If current active conversation is already empty, just stay on it
        if (messages.length === 0 && activeConversation) {
            if (window.innerWidth < 768) setIsSidebarOpen(false);
            textareaRef.current?.focus();
            return;
        }

        const action = await dispatch(createConversation("New Chat"));
        if (createConversation.fulfilled.match(action)) {
            if (window.innerWidth < 768) setIsSidebarOpen(false);
            textareaRef.current?.focus();
        }
    };

    // Start editing title
    const handleStartRename = (e, conv) => {
        e.stopPropagation();
        setEditingConvId(conv.id);
        setEditTitle(conv.title || "New Chat");
    };

    // Save title
    const handleSaveRename = async (e, id) => {
        e.stopPropagation();
        const trimmed = editTitle.trim();
        if (trimmed) {
            await dispatch(renameConversation({ id, title: trimmed }));
        }
        setEditingConvId(null);
    };

    // Cancel rename
    const handleCancelRename = (e) => {
        e.stopPropagation();
        setEditingConvId(null);
    };

    // Delete conversation
    const handleDeleteConversation = async (e, id) => {
        e.stopPropagation();
        if (window.confirm("Are you sure you want to delete this chat?")) {
            const isDeletingActive = id === activeConversationId;
            const remaining = conversations.filter((c) => c.id !== id);
            await dispatch(deleteConversation(id));
            if (isDeletingActive) {
                if (remaining.length > 0) {
                    dispatch(fetchConversationById(remaining[0].id));
                } else {
                    dispatch(createConversation("New Chat"));
                }
            }
        }
    };

    const handleStopStreaming = () => {
        abortControllerRef.current?.abort();
    };

    // Send a message with SSE streaming
    const sendMessage = async (questionText) => {
        const text = (questionText || input).trim();
        if (!text || isSendingMessage) return;

        setInput("");
        dispatch(clearChatError());

        let convId = activeConversationId;
        if (!convId) {
            const createAction = await dispatch(createConversation("New Chat"));
            if (createConversation.fulfilled.match(createAction)) {
                convId = createAction.payload.id;
            } else {
                return;
            }
        }

        const tempId = createStreamId();
        const controller = new AbortController();
        abortControllerRef.current = controller;

        // 1. Optimistic user message + empty streaming assistant placeholder
        dispatch(addOptimisticUserMessage({ content: text }));
        dispatch(startAssistantStream({ tempId }));

        let receivedDone = false;

        const handleParsedEvent = (parsed) => {
            if (!parsed) return;
            if (parsed.event === "sources") {
                dispatch(
                    setStreamSources({
                        tempId,
                        sources: parsed.data?.sources || [],
                    })
                );
            } else if (parsed.event === "chunk") {
                const token = parsed.data?.text || "";
                if (token) {
                    dispatch(appendStreamToken({ tempId, token }));
                }
            } else if (parsed.event === "done") {
                receivedDone = true;
                dispatch(
                    finishAssistantStream({
                        tempId,
                        conversationId: convId,
                        title: parsed.data?.title,
                        assistantMessage: parsed.data?.assistantMessage,
                    })
                );
            } else if (parsed.event === "error") {
                throw new Error(
                    parsed.data?.message || "Failed to generate an answer"
                );
            }
        };

        try {
            const response = await fetch(`${API_BASE_URL}/rag/ask/stream`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    question: text,
                    conversationId: convId,
                    documentIds:
                        selectedDocumentIds.length > 0
                            ? selectedDocumentIds
                            : null,
                    collection: selectedCollection || null,
                }),
                signal: controller.signal,
            });

            if (!response.ok) {
                let errMsg = "Failed to generate an answer";
                try {
                    const errBody = await response.json();
                    errMsg = errBody?.message || errMsg;
                } catch {
                    // ignore non-JSON error body
                }
                throw new Error(errMsg);
            }

            if (!response.body) {
                throw new Error("Streaming is not supported by this browser.");
            }

            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let buffer = "";

            while (true) {
                const { value, done } = await reader.read();
                if (done) break;

                buffer += decoder.decode(value, { stream: true });
                buffer = buffer.replace(/\r\n/g, "\n");

                const blocks = buffer.split("\n\n");
                buffer = blocks.pop() || "";

                for (const block of blocks) {
                    if (block.trim()) {
                        handleParsedEvent(parseSseEvent(block));
                    }
                }
            }

            const remaining = (buffer + decoder.decode()).replace(/\r\n/g, "\n").trim();
            if (remaining) {
                handleParsedEvent(parseSseEvent(remaining));
            }

            if (!receivedDone) {
                dispatch(
                    finishAssistantStream({
                        tempId,
                        conversationId: convId,
                    })
                );
            }
        } catch (err) {
            if (err.name === "AbortError") {
                dispatch(
                    finishAssistantStream({
                        tempId,
                        conversationId: convId,
                    })
                );
            } else {
                dispatch(
                    failAssistantStream({
                        tempId,
                        error:
                            err.message ||
                            "Failed to get an answer. Please try again.",
                    })
                );
            }
        } finally {
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        sendMessage();
    };

    const handleKeyDown = (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    const handleCopy = (content, id) => {
        navigator.clipboard.writeText(content);
        setCopiedMsgId(id);
        setTimeout(() => setCopiedMsgId(null), 2000);
    };

    const toggleSourceExpand = (sourceKey) => {
        setExpandedSources((prev) => ({
            ...prev,
            [sourceKey]: !prev[sourceKey],
        }));
    };

    const getSourceKey = (msgKey, src, index) => {
        return `${msgKey}-src-${src.documentId || index}-${src.chunkIndex || index}`;
    };

    const handleCitationClick = (msgKey, sources, citationNumber) => {
        const sourceIndex = sources.findIndex(
            (src, index) =>
                Number(src.number || index + 1) === Number(citationNumber)
        );

        if (sourceIndex === -1) return;

        const src = sources[sourceIndex];
        const sourceKey = getSourceKey(msgKey, src, sourceIndex);

        // Expand the selected source card.
        setExpandedSources((prev) => ({
            ...prev,
            [sourceKey]: true,
        }));

        // Scroll after React updates the expanded source.
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                document.getElementById(`source-${sourceKey}`)
                    ?.scrollIntoView({
                        behavior: "smooth",
                        block: "center",
                    });
            });
        });
    };

    const renderCitationMarkdown = (content, sources) => {
        if (!sources?.length) return content;

        const validNumbers = new Set(
            sources.map((src, index) => Number(src.number || index + 1))
        );

        // Convert [1], [2] into identifiable Markdown links without breaking existing [1](url) links.
        return content.replace(/\[(\d+)\](?!\()/g, (match, number) => {
            if (!validNumbers.has(Number(number))) return match;

            return `[${number}](#rag-citation-${number})`;
        });
    };


    const hasMessages = messages.length > 0;

    return (
        <div className={`rag-chat-layout ${isSidebarOpen ? "sidebar-open" : "sidebar-collapsed"}`}>
            {/* ── Left Sidebar (Conversation History) ── */}
            <aside className="rag-sidebar">
                {/* Sidebar Header */}
                <div className="rag-sidebar-header">
                    <div className="rag-sidebar-title-group">
                        <MessageSquare className="rag-sidebar-icon" />
                        <h2>Chat History</h2>
                        <span className="rag-chat-count">{conversations.length}</span>
                    </div>

                    <button
                        className="rag-sidebar-close-btn"
                        onClick={() => setIsSidebarOpen(false)}
                        aria-label="Close sidebar"
                    >
                        <PanelLeftClose size={18} />
                    </button>
                </div>

                {/* New Chat Button */}
                <div className="rag-new-chat-wrapper">
                    <button
                        className="rag-new-chat-btn"
                        onClick={handleNewChat}
                        disabled={isSendingMessage}
                    >
                        <Plus size={18} />
                        <span>New Chat</span>
                    </button>
                </div>

                {/* Conversation Search Bar */}
                {conversations.length > 3 && (
                    <div className="rag-sidebar-search">
                        <Search size={14} className="rag-search-icon" />
                        <input
                            type="text"
                            placeholder="Search chats..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                        {searchQuery && (
                            <button
                                className="rag-search-clear"
                                onClick={() => setSearchQuery("")}
                            >
                                <X size={12} />
                            </button>
                        )}
                    </div>
                )}

                {/* Conversations List */}
                <div className="rag-conversations-list">
                    {isLoadingConversations && conversations.length === 0 ? (
                        <div className="rag-sidebar-loading">
                            <span className="spinner" />
                            <span>Loading chats...</span>
                        </div>
                    ) : filteredConversations.length === 0 ? (
                        <div className="rag-sidebar-empty">
                            <p>{searchQuery ? "No matching chats found." : "No chats yet."}</p>
                            {!searchQuery && (
                                <button
                                    className="rag-empty-create-btn"
                                    onClick={handleNewChat}
                                >
                                    Start your first chat
                                </button>
                            )}
                        </div>
                    ) : (
                        filteredConversations.map((conv) => {
                            const isActive = conv.id === activeConversationId;
                            const isEditing = editingConvId === conv.id;

                            return (
                                <div
                                    key={conv.id}
                                    className={`rag-conv-item ${isActive ? "active" : ""}`}
                                    onClick={() => handleSelectConversation(conv.id)}
                                >
                                    <div className="rag-conv-main">
                                        <MessageSquare size={16} className="rag-conv-icon" />

                                        {isEditing ? (
                                            <form
                                                className="rag-conv-rename-form"
                                                onSubmit={(e) => {
                                                    e.preventDefault();
                                                    handleSaveRename(e, conv.id);
                                                }}
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                <input
                                                    type="text"
                                                    value={editTitle}
                                                    onChange={(e) => setEditTitle(e.target.value)}
                                                    autoFocus
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Escape") handleCancelRename(e);
                                                    }}
                                                />
                                                <button
                                                    type="submit"
                                                    className="rag-btn-icon save"
                                                    title="Save"
                                                >
                                                    <Check size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    className="rag-btn-icon cancel"
                                                    onClick={handleCancelRename}
                                                    title="Cancel"
                                                >
                                                    <X size={14} />
                                                </button>
                                            </form>
                                        ) : (
                                            <div className="rag-conv-info">
                                                <span className="rag-conv-title" title={conv.title || "New Chat"}>
                                                    {conv.title || "New Chat"}
                                                </span>
                                                <span className="rag-conv-time">
                                                    {formatRelativeTime(conv.updated_at || conv.created_at)}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {!isEditing && (
                                        <div className="rag-conv-actions" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                className="rag-btn-icon"
                                                onClick={(e) => handleStartRename(e, conv)}
                                                title="Rename chat"
                                            >
                                                <Pencil size={13} />
                                            </button>
                                            <button
                                                className="rag-btn-icon delete"
                                                onClick={(e) => handleDeleteConversation(e, conv.id)}
                                                title="Delete chat"
                                            >
                                                <Trash2 size={13} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Sidebar Footer */}
                <div className="rag-sidebar-footer">
                    <Link to="/search" className="rag-sidebar-link">
                        <Search size={16} />
                        <span>Semantic Search</span>
                    </Link>
                    <Link to="/documents" className="rag-sidebar-link">
                        <FileText size={16} />
                        <span>Manage Documents</span>
                    </Link>
                </div>
            </aside>

            {/* Mobile Backdrop Overlay */}
            {isSidebarOpen && (
                <div
                    className="rag-sidebar-backdrop"
                    onClick={() => setIsSidebarOpen(false)}
                />
            )}

            {/* ── Main Chat Area ── */}
            <main className="rag-main-content">
                {/* Navbar */}
                <header className="rag-chat-navbar">
                    <div className="rag-navbar-left">
                        {!isSidebarOpen && (
                            <button
                                className="rag-sidebar-toggle-btn"
                                onClick={() => setIsSidebarOpen(true)}
                                aria-label="Open sidebar"
                                title="Open chat history"
                            >
                                <PanelLeft size={19} />
                            </button>
                        )}

                        <div className="rag-active-chat-heading">
                            <span className="rag-brand-text">Second Brain AI</span>
                            {activeConversation && (
                                <>
                                    <span className="rag-heading-divider">/</span>
                                    <span className="rag-active-chat-title" title={activeConversation.title}>
                                        {activeConversation.title || "New Chat"}
                                    </span>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="rag-navbar-right">
                        <Link to="/documents" className="rag-nav-docs-link">
                            <ArrowLeft size={16} />
                            <span>Documents</span>
                        </Link>

                        {user && (
                            <div className="docs-navbar-user">
                                <div className="docs-navbar-avatar">
                                    {getInitials(user.name)}
                                </div>
                                <span>{user.name}</span>
                            </div>
                        )}

                        <button
                            className="btn-logout"
                            onClick={handleLogout}
                            title="Sign out"
                        >
                            <LogOut size={16} />
                            <span>Logout</span>
                        </button>
                    </div>
                </header>

                {/* Chat Scroll Area */}
                <div className="rag-chat-scroll-area">
                    {/* Welcome Header — shown when active chat has no messages */}
                    {!hasMessages && !isLoadingMessages && (
                        <div className="rag-chat-header">
                            <div className="rag-chat-header-icon">
                                <Sparkles />
                            </div>
                            <h1>Ask your Second Brain</h1>
                            <p>
                                Ask questions about your uploaded documents and get
                                AI-powered answers grounded in your notes with source citations.
                            </p>

                            <div className="rag-suggestions">
                                {SUGGESTION_PROMPTS.map((s, i) => (
                                    <button
                                        key={i}
                                        className="rag-suggestion-chip"
                                        onClick={() => sendMessage(s.text)}
                                        disabled={isSendingMessage}
                                    >
                                        {s.icon}
                                        <span>{s.text}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Messages Loading Spinner */}
                    {isLoadingMessages && (
                        <div className="rag-messages-loading">
                            <span className="spinner" />
                            <span>Loading conversation history...</span>
                        </div>
                    )}

                    {/* Messages List */}
                    <div className="rag-messages">
                        {messages.map((msg) => {
                            if (msg.isStreaming && !msg.content) {
                                return null;
                            }

                            const isUser = msg.role === "user";
                            const msgKey = msg.id || `${msg.role}-${msg.created_at}`;

                            return (
                                <div
                                    key={msgKey}
                                    className={`rag-message ${isUser ? "user" : "assistant"}`}
                                >
                                    {/* Avatar */}
                                    <div
                                        className={`rag-avatar ${isUser ? "human" : "ai"}`}
                                    >
                                        {isUser ? (
                                            getInitials(user?.name)
                                        ) : (
                                            <Sparkles size={18} />
                                        )}
                                    </div>

                                    {/* Bubble */}
                                    <div className="rag-bubble">
                                        <div className="rag-bubble-body">
                                            {isUser ? (
                                                <p className="rag-user-text">{msg.content}</p>
                                            ) : (
                                                <>

                                                    <ReactMarkdown
                                                        remarkPlugins={[remarkGfm]}
                                                        components={{
                                                            a: ({ href, children, ...props }) => {
                                                                const citationMatch = href?.match(
                                                                    /^#rag-citation-(\d+)$/
                                                                );

                                                                if (citationMatch) {
                                                                    return (
                                                                        <button
                                                                            type="button"
                                                                            className="rag-citation-chip"
                                                                            onClick={() =>
                                                                                handleCitationClick(
                                                                                    msgKey,
                                                                                    msg.sources || [],
                                                                                    Number(citationMatch[1])
                                                                                )
                                                                            }
                                                                            title={`View source ${citationMatch[1]}`}
                                                                        >
                                                                            [{citationMatch[1]}]
                                                                        </button>
                                                                    );
                                                                }

                                                                return (
                                                                    <a
                                                                        href={href}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        {...props}
                                                                    >
                                                                        {children}
                                                                    </a>
                                                                );
                                                            },
                                                        }}
                                                    >
                                                        {renderCitationMarkdown(
                                                            msg.content,
                                                            msg.sources || []
                                                        )}
                                                    </ReactMarkdown>

                                                    {msg.isStreaming && (
                                                        <span
                                                            className="rag-stream-cursor"
                                                            aria-hidden="true"
                                                        />
                                                    )}
                                                </>
                                            )}
                                        </div>

                                        {/* Assistant message action bar */}
                                        {!isUser && !msg.isStreaming && (
                                            <div className="rag-message-actions">
                                                <button
                                                    className="rag-msg-action-btn"
                                                    onClick={() => handleCopy(msg.content, msgKey)}
                                                    title="Copy response"
                                                >
                                                    {copiedMsgId === msgKey ? (
                                                        <>
                                                            <Check size={13} className="text-green" />
                                                            <span>Copied!</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy size={13} />
                                                            <span>Copy</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>
                                        )}

                                        {/* Source Citations with Expandable Content */}
                                        {!isUser && msg.sources && msg.sources.length > 0 && (
                                            <div className="rag-sources">
                                                <div className="rag-sources-label">
                                                    <BookOpen size={13} />
                                                    <span>Verified Sources ({msg.sources.length})</span>
                                                </div>
                                                <div className="rag-source-list">
                                                    {msg.sources.map((src, sIdx) => {
                                                        const sourceKey = getSourceKey(msgKey, src, sIdx);
                                                        const isExpanded = !!expandedSources[sourceKey];

                                                        return (
                                                            <div
                                                                id={`source-${sourceKey}`}
                                                                key={sourceKey}
                                                                className={`rag-source-item ${isExpanded ? "expanded" : ""}`}
                                                            >
                                                                <div
                                                                    className="rag-source-header"
                                                                    onClick={() => toggleSourceExpand(sourceKey)}
                                                                >
                                                                    <span className="rag-source-number">
                                                                        {src.number || sIdx + 1}
                                                                    </span>
                                                                    <span className="rag-source-title" title={src.title}>
                                                                        {src.title}
                                                                    </span>
                                                                    {src.similarity != null ? (
                                                                        <span className="rag-source-similarity">
                                                                            {(src.similarity * 100).toFixed(1)}% match
                                                                        </span>
                                                                    ) : (
                                                                        <span className="rag-source-similarity keyword">
                                                                            Keyword match
                                                                        </span>
                                                                    )}
                                                                    {src.documentId && (
                                                                        <button
                                                                            type="button"
                                                                            className="rag-source-preview-btn"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                setPreviewDocument({
                                                                                    documentId: src.documentId,
                                                                                    highlightText: src.content || "",
                                                                                });
                                                                            }}
                                                                            title="Open in Document Preview"
                                                                        >
                                                                            Preview
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        type="button"
                                                                        className="rag-source-expand-btn"
                                                                        aria-label={isExpanded ? "Collapse source preview" : "Expand source preview"}
                                                                    >
                                                                        {isExpanded ? (
                                                                            <ChevronUp size={14} />
                                                                        ) : (
                                                                            <ChevronDown size={14} />
                                                                        )}
                                                                    </button>
                                                                </div>

                                                                {isExpanded && src.content && (
                                                                    <div className="rag-source-content">
                                                                        <p>{src.content}</p>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}

                        {/* Typing / Searching indicator (until first token arrives) */}
                        {isSendingMessage &&
                            messages.some((m) => m.isStreaming && !m.content) && (
                                <div className="rag-message assistant">
                                    <div className="rag-avatar ai">
                                        <Sparkles size={18} />
                                    </div>
                                    <div className="rag-bubble rag-typing-bubble">
                                        <div className="rag-typing-dots">
                                            <span></span>
                                            <span></span>
                                            <span></span>
                                        </div>
                                        <span className="rag-typing-text">
                                            Searching documents &amp; generating answer...
                                        </span>
                                    </div>
                                </div>
                            )}

                        {/* Error Alert */}
                        {chatError && (
                            <div className="rag-error">
                                <AlertCircle size={16} />
                                <span>{chatError}</span>
                                <button
                                    className="rag-error-dismiss"
                                    onClick={() => dispatch(clearChatError())}
                                    title="Dismiss"
                                >
                                    <X size={14} />
                                </button>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>
                </div>

                {/* Fixed Bottom Input Bar */}
                <div className="rag-input-wrapper">
                    <div className="rag-input-inner">
                        {/* Scope Selector Bar */}
                        <div className="rag-scope-bar" ref={scopePickerRef}>
                            <button
                                type="button"
                                className={`rag-scope-trigger ${hasActiveScope ? "active" : ""}`}
                                onClick={() => setIsScopeOpen((prev) => !prev)}
                                disabled={isSendingMessage}
                            >
                                <Filter size={13} />
                                <span className="rag-scope-label" title={scopeLabel}>
                                    Scope: {scopeLabel}
                                </span>
                                {isScopeOpen ? (
                                    <ChevronUp size={13} />
                                ) : (
                                    <ChevronDown size={13} />
                                )}
                            </button>

                            {hasActiveScope && (
                                <button
                                    type="button"
                                    className="rag-scope-clear-btn"
                                    onClick={handleClearScope}
                                    disabled={isSendingMessage}
                                    title="Reset to all documents"
                                >
                                    <X size={12} />
                                    <span>Clear</span>
                                </button>
                            )}

                            <div className="rag-study-tools">
                                {STUDY_TOOLS.map((tool) => (
                                    <button
                                        key={tool.label}
                                        type="button"
                                        className="rag-study-tool-btn"
                                        onClick={() => sendMessage(tool.prompt)}
                                        disabled={isSendingMessage}
                                        title={tool.prompt}
                                    >
                                        {tool.icon}
                                        <span>{tool.label}</span>
                                    </button>
                                ))}
                            </div>

                            {isScopeOpen && (
                                <div className="rag-scope-popover">
                                    <div className="rag-scope-popover-header">
                                        <span>Filter Knowledge Scope</span>
                                        {hasActiveScope && (
                                            <button
                                                type="button"
                                                className="rag-scope-reset-link"
                                                onClick={handleClearScope}
                                            >
                                                Reset all
                                            </button>
                                        )}
                                    </div>

                                    {/* Collections */}
                                    {collections.length > 0 && (
                                        <div className="rag-scope-section">
                                            <div className="rag-scope-section-title">
                                                <Folder size={12} />
                                                <span>Collection</span>
                                            </div>
                                            <div className="rag-scope-collections">
                                                <button
                                                    type="button"
                                                    className={`rag-scope-chip ${!selectedCollection ? "selected" : ""}`}
                                                    onClick={() => handleSelectCollection("")}
                                                >
                                                    All
                                                </button>
                                                {collections.map((col) => (
                                                    <button
                                                        key={col}
                                                        type="button"
                                                        className={`rag-scope-chip ${selectedCollection === col ? "selected" : ""}`}
                                                        onClick={() =>
                                                            handleSelectCollection(
                                                                selectedCollection === col ? "" : col
                                                            )
                                                        }
                                                    >
                                                        {col}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Documents */}
                                    <div className="rag-scope-section">
                                        <div className="rag-scope-section-title">
                                            <FileText size={12} />
                                            <span>
                                                Specific Documents ({selectedDocumentIds.length} selected)
                                            </span>
                                        </div>

                                        {documentsLoading && documents.length === 0 ? (
                                            <div className="rag-scope-empty">
                                                Loading documents...
                                            </div>
                                        ) : visibleScopeDocuments.length === 0 ? (
                                            <div className="rag-scope-empty">
                                                No documents available in this scope.
                                            </div>
                                        ) : (
                                            <div className="rag-scope-doc-list">
                                                {visibleScopeDocuments.map((doc) => {
                                                    const checked = selectedDocumentIds.includes(doc.id);
                                                    return (
                                                        <label
                                                            key={doc.id}
                                                            className={`rag-scope-doc-item ${checked ? "checked" : ""}`}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={checked}
                                                                onChange={() => handleToggleDocument(doc.id)}
                                                            />
                                                            <span
                                                                className="rag-scope-doc-name"
                                                                title={doc.title || doc.filename}
                                                            >
                                                                {doc.title || doc.filename}
                                                            </span>
                                                            {doc.collection && (
                                                                <span className="rag-scope-doc-col">
                                                                    {doc.collection}
                                                                </span>
                                                            )}
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>

                        <form className="rag-input-form" onSubmit={handleSubmit}>
                            <textarea
                                ref={textareaRef}
                                rows={1}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder="Ask a question about your documents... (Shift+Enter for new line)"
                                disabled={isSendingMessage}
                            />
                            {isSendingMessage ? (
                                <button
                                    type="button"
                                    className="rag-stop-btn"
                                    onClick={handleStopStreaming}
                                    aria-label="Stop generating"
                                    title="Stop generating"
                                >
                                    <Square size={16} fill="currentColor" />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className="rag-send-btn"
                                    disabled={!input.trim()}
                                    aria-label="Send message"
                                    title="Send question"
                                >
                                    <Send size={18} />
                                </button>
                            )}
                        </form>
                        <p className="rag-input-hint">
                            Answers are grounded in your uploaded documents with cited references
                        </p>
                    </div>
                </div>
            </main>

            {previewDocument && (
                <DocumentPreviewModal
                    documentId={previewDocument.documentId}
                    highlightText={previewDocument.highlightText}
                    onClose={() => setPreviewDocument(null)}
                />
            )}
        </div>
    );
};

export default RagChat;
