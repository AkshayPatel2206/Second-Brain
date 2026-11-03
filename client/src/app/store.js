import { configureStore } from "@reduxjs/toolkit";
import documentReducer from "../features/documents/documentSlice";
import authReducer from "../features/auth/authSlice";
import chatReducer from "../features/chat/chatSlice";

export const store = configureStore({
    reducer: {
        documents: documentReducer,
        auth: authReducer,
        chat: chatReducer,
    },
});
