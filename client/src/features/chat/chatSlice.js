import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance from "../../api/axios";

// Helper to safely parse sources regardless of JSON/string format
export const parseSources = (sources) => {
    if (!sources) return [];
    if (Array.isArray(sources)) return sources;
    if (typeof sources === "string") {
        try {
            const parsed = JSON.parse(sources);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }
    return [];
};

// 1. Fetch all conversations for user
export const fetchConversations = createAsyncThunk(
    "chat/fetchConversations",
    async (_, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.get("/conversations");
            return res.data.conversations || [];
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to load conversations"
            );
        }
    }
);

// 2. Fetch single conversation by ID with its messages
export const fetchConversationById = createAsyncThunk(
    "chat/fetchConversationById",
    async (id, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.get(`/conversations/${id}`);
            return {
                conversation: res.data.conversation,
                messages: (res.data.messages || []).map((msg) => ({
                    ...msg,
                    sources: parseSources(msg.sources),
                })),
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to load messages"
            );
        }
    }
);

// 3. Create a new conversation
export const createConversation = createAsyncThunk(
    "chat/createConversation",
    async (title = "New Chat", { rejectWithValue }) => {
        try {
            const res = await axiosInstance.post("/conversations", { title });
            return res.data.conversation;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to create conversation"
            );
        }
    }
);

// 4. Rename a conversation
export const renameConversation = createAsyncThunk(
    "chat/renameConversation",
    async ({ id, title }, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.patch(`/conversations/${id}`, { title });
            return res.data.conversation;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to rename conversation"
            );
        }
    }
);

// 5. Delete a conversation
export const deleteConversation = createAsyncThunk(
    "chat/deleteConversation",
    async (id, { rejectWithValue }) => {
        try {
            await axiosInstance.delete(`/conversations/${id}`);
            return id;
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to delete conversation"
            );
        }
    }
);

// 6. Ask question (RAG)
export const askQuestion = createAsyncThunk(
    "chat/askQuestion",
    async ({ question, conversationId }, { rejectWithValue }) => {
        try {
            const res = await axiosInstance.post("/rag/ask", {
                question,
                conversationId,
            });
            return {
                ...res.data,
                sources: parseSources(res.data.sources),
            };
        } catch (error) {
            return rejectWithValue(
                error.response?.data?.message || "Failed to generate answer"
            );
        }
    }
);

const initialState = {
    conversations: [],
    activeConversationId: null,
    messages: [],
    isLoadingConversations: false,
    isLoadingMessages: false,
    isSendingMessage: false,
    error: null,
};

const chatSlice = createSlice({
    name: "chat",
    initialState,
    reducers: {
        setActiveConversation: (state, action) => {
            state.activeConversationId = action.payload;
        },
        clearChatError: (state) => {
            state.error = null;
        },
        addOptimisticUserMessage: (state, action) => {
            state.messages.push({
                id: action.payload.id || Date.now(),
                role: "user",
                content: action.payload.content,
                created_at: new Date().toISOString(),
            });
        },
        startAssistantStream: (state, action) => {
            const { tempId } = action.payload;
            state.isSendingMessage = true;
            state.error = null;
            state.messages.push({
                id: tempId,
                role: "assistant",
                content: "",
                sources: [],
                isStreaming: true,
                created_at: new Date().toISOString(),
            });
        },
        setStreamSources: (state, action) => {
            const { tempId, sources } = action.payload;
            const msg = state.messages.find((m) => m.id === tempId);
            if (msg) {
                msg.sources = parseSources(sources);
            }
        },
        appendStreamToken: (state, action) => {
            const { tempId, token } = action.payload;
            const msg = state.messages.find((m) => m.id === tempId);
            if (msg) {
                msg.content += token;
            }
        },
        finishAssistantStream: (state, action) => {
            const { tempId, conversationId, title, assistantMessage } =
                action.payload;
            state.isSendingMessage = false;

            const msgIndex = state.messages.findIndex((m) => m.id === tempId);
            if (msgIndex !== -1) {
                const current = state.messages[msgIndex];
                if (assistantMessage) {
                    state.messages[msgIndex] = {
                        ...current,
                        ...assistantMessage,
                        sources: parseSources(
                            assistantMessage.sources ?? current.sources
                        ),
                        isStreaming: false,
                    };
                } else if (!current.content.trim()) {
                    // Remove empty placeholder if aborted before any token arrived
                    state.messages.splice(msgIndex, 1);
                } else {
                    current.isStreaming = false;
                }
            }

            if (conversationId) {
                const convIdx = state.conversations.findIndex(
                    (c) => c.id === conversationId
                );
                if (convIdx !== -1) {
                    const existing = state.conversations[convIdx];
                    const updated = {
                        ...existing,
                        title: title || existing.title,
                        updated_at: new Date().toISOString(),
                    };
                    state.conversations.splice(convIdx, 1);
                    state.conversations.unshift(updated);
                }
            }
        },
        failAssistantStream: (state, action) => {
            const { tempId, error } = action.payload;
            state.isSendingMessage = false;
            state.error = error;

            const msgIndex = state.messages.findIndex((m) => m.id === tempId);
            if (msgIndex !== -1) {
                if (!state.messages[msgIndex].content.trim()) {
                    state.messages.splice(msgIndex, 1);
                } else {
                    state.messages[msgIndex].isStreaming = false;
                }
            }
        },
    },
    extraReducers: (builder) => {
        builder
            // fetchConversations
            .addCase(fetchConversations.pending, (state) => {
                state.isLoadingConversations = true;
                state.error = null;
            })
            .addCase(fetchConversations.fulfilled, (state, action) => {
                state.isLoadingConversations = false;
                state.conversations = action.payload;
            })
            .addCase(fetchConversations.rejected, (state, action) => {
                state.isLoadingConversations = false;
                state.error = action.payload;
            })

            // fetchConversationById
            .addCase(fetchConversationById.pending, (state) => {
                state.isLoadingMessages = true;
                state.error = null;
            })
            .addCase(fetchConversationById.fulfilled, (state, action) => {
                state.isLoadingMessages = false;
                state.messages = action.payload.messages;
                state.activeConversationId = action.payload.conversation.id;
            })
            .addCase(fetchConversationById.rejected, (state, action) => {
                state.isLoadingMessages = false;
                state.error = action.payload;
            })

            // createConversation
            .addCase(createConversation.fulfilled, (state, action) => {
                state.conversations.unshift(action.payload);
                state.activeConversationId = action.payload.id;
                state.messages = [];
            })

            // renameConversation
            .addCase(renameConversation.fulfilled, (state, action) => {
                const updated = action.payload;
                const idx = state.conversations.findIndex((c) => c.id === updated.id);
                if (idx !== -1) {
                    state.conversations[idx] = {
                        ...state.conversations[idx],
                        title: updated.title,
                        updated_at: updated.updated_at,
                    };
                }
            })

            // deleteConversation
            .addCase(deleteConversation.fulfilled, (state, action) => {
                const deletedId = action.payload;
                state.conversations = state.conversations.filter(
                    (c) => c.id !== deletedId
                );
                if (state.activeConversationId === deletedId) {
                    if (state.conversations.length > 0) {
                        state.activeConversationId = state.conversations[0].id;
                        // messages will be fetched by component watching activeConversationId
                    } else {
                        state.activeConversationId = null;
                        state.messages = [];
                    }
                }
            })

            // askQuestion
            .addCase(askQuestion.pending, (state) => {
                state.isSendingMessage = true;
                state.error = null;
            })
            .addCase(askQuestion.fulfilled, (state, action) => {
                state.isSendingMessage = false;
                const { answer, sources, title, conversationId, assistantMessage } =
                    action.payload;

                // Append assistant message
                state.messages.push({
                    id: assistantMessage?.id || Date.now(),
                    role: "assistant",
                    content: answer,
                    sources: sources || [],
                    created_at:
                        assistantMessage?.created_at || new Date().toISOString(),
                });

                // Update conversation in list (title and move to top)
                const convIdx = state.conversations.findIndex(
                    (c) => c.id === conversationId
                );
                if (convIdx !== -1) {
                    const existing = state.conversations[convIdx];
                    const updated = {
                        ...existing,
                        title: title || existing.title,
                        updated_at: new Date().toISOString(),
                    };
                    state.conversations.splice(convIdx, 1);
                    state.conversations.unshift(updated);
                }
            })
            .addCase(askQuestion.rejected, (state, action) => {
                state.isSendingMessage = false;
                state.error = action.payload;
            });
    },
});

export const {
    setActiveConversation,
    clearChatError,
    addOptimisticUserMessage,
    startAssistantStream,
    setStreamSources,
    appendStreamToken,
    finishAssistantStream,
    failAssistantStream,
} = chatSlice.actions;

export default chatSlice.reducer;

