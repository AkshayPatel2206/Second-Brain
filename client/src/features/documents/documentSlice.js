import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import axiosInstance from "../../api/axios";

const initialState = {
  documents: [],
  loading: false,
  savingNote: false,
  error: null,
};

export const fetchDocuments = createAsyncThunk(
  "documents/fetchDocuments",
  async (_, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.get("/documents");
      return data.documents;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch documents"
      );
    }
  }
);

export const refreshDocuments = createAsyncThunk(
  "documents/refreshDocuments",
  async (searchQuery = "", { rejectWithValue }) => {
    try {
      const url = searchQuery.trim()
        ? `/documents/search?q=${encodeURIComponent(searchQuery.trim())}`
        : "/documents";
      const { data } = await axiosInstance.get(url);
      return data.documents;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to refresh documents"
      );
    }
  }
);

export const uploadDocument = createAsyncThunk(
  "documents/uploadDocument",
  async (payload, { rejectWithValue }) => {
    try {
      const file = payload instanceof File ? payload : payload.file;
      const collection =
        payload instanceof File ? undefined : payload.collection;

      const formData = new FormData();
      formData.append("document", file);
      if (collection && collection.trim()) {
        formData.append("collection", collection.trim());
      }

      const { data } = await axiosInstance.post(
        "/documents/upload",
        formData
      );

      return data.document;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to upload document"
      );
    }
  }
);

export const createNote = createAsyncThunk(
  "documents/createNote",
  async ({ title, content, collection }, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.post("/documents/note", {
        title,
        content,
        collection,
      });
      return data.document;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to create note"
      );
    }
  }
);

export const updateDocument = createAsyncThunk(
  "documents/updateDocument",
  async ({ id, title, collection, content }, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.patch(`/documents/${id}`, {
        title,
        collection,
        ...(content !== undefined ? { content } : {}),
      });
      return data.document;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to update document"
      );
    }
  }
);

export const deleteDocument = createAsyncThunk(
  "documents/deleteDocument",
  async (id, { rejectWithValue }) => {
    try {
      await axiosInstance.delete(`/documents/${id}`);

      return id;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to delete document"
      );
    }
  }
);

export const searchDocuments = createAsyncThunk(
  "documents/searchDocuments",
  async (query, { rejectWithValue }) => {
    try {
      const { data } = await axiosInstance.get(
        `/documents/search?q=${encodeURIComponent(query)}`
      );

      return data.documents;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to search documents"
      );
    }
  }
);

const documentSlice = createSlice({
  name: "documents",
  initialState,
  reducers: {
    clearDocumentError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchDocuments.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.documents = action.payload;
      })
      .addCase(fetchDocuments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(refreshDocuments.fulfilled, (state, action) => {
        state.documents = action.payload;
      })
      .addCase(uploadDocument.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(uploadDocument.fulfilled, (state, action) => {
        state.loading = false;
        state.documents.unshift(action.payload);
      })
      .addCase(uploadDocument.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createNote.pending, (state) => {
        state.savingNote = true;
        state.error = null;
      })
      .addCase(createNote.fulfilled, (state, action) => {
        state.savingNote = false;
        state.documents.unshift(action.payload);
      })
      .addCase(createNote.rejected, (state, action) => {
        state.savingNote = false;
        state.error = action.payload;
      })
      .addCase(updateDocument.pending, (state) => {
        state.savingNote = true;
        state.error = null;
      })
      .addCase(updateDocument.fulfilled, (state, action) => {
        state.savingNote = false;
        const updated = action.payload;
        const index = state.documents.findIndex((d) => d.id === updated.id);
        if (index !== -1) {
          state.documents[index] = updated;
        }
      })
      .addCase(updateDocument.rejected, (state, action) => {
        state.savingNote = false;
        state.error = action.payload;
      })
      .addCase(deleteDocument.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(deleteDocument.fulfilled, (state, action) => {
        state.loading = false;

        state.documents = state.documents.filter(
          (document) => document.id !== action.payload
        );
      })
      .addCase(deleteDocument.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(searchDocuments.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(searchDocuments.fulfilled, (state, action) => {
        state.loading = false;
        state.documents = action.payload;
      })
      .addCase(searchDocuments.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearDocumentError } = documentSlice.actions;
export default documentSlice.reducer;
