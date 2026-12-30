const { z } = require("zod");

const idOrUuid = z.union([
    z.number().int().positive(),
    z.string().trim().min(1, "Invalid ID"),
]);

const registerSchema = z.object({
    name: z
        .string({ error: "Name is required" })
        .trim()
        .min(1, "Name is required")
        .max(100, "Name must be at most 100 characters"),
    email: z
        .string({ error: "Email is required" })
        .trim()
        .email("Valid email is required")
        .toLowerCase(),
    password: z
        .string({ error: "Password is required" })
        .min(6, "Password must be at least 6 characters")
        .max(128, "Password must be at most 128 characters"),
});

const loginSchema = z.object({
    email: z
        .string({ error: "Email is required" })
        .trim()
        .email("Valid email is required"),
    password: z
        .string({ error: "Password is required" })
        .min(1, "Password is required"),
});

const createNoteSchema = z.object({
    title: z
        .string({ error: "Note title is required" })
        .trim()
        .min(1, "Note title is required")
        .max(200, "Note title must be at most 200 characters"),
    content: z
        .string({ error: "Note content is required" })
        .trim()
        .min(1, "Note content is required"),
    collection: z
        .string()
        .trim()
        .max(80, "Collection name must be at most 80 characters")
        .optional()
        .default("General"),
});

const updateDocumentSchema = z
    .object({
        title: z
            .string()
            .trim()
            .min(1, "Title cannot be empty")
            .max(200, "Title must be at most 200 characters")
            .optional(),
        collection: z
            .string()
            .trim()
            .max(80, "Collection name must be at most 80 characters")
            .optional(),
        content: z
            .string()
            .trim()
            .min(1, "Note content cannot be empty")
            .optional(),
    })
    .refine(
        (data) =>
            data.title !== undefined ||
            data.collection !== undefined ||
            data.content !== undefined,
        {
            message: "At least one field (title, collection, or content) is required",
        }
    );

const createConversationSchema = z.object({
    title: z
        .string()
        .trim()
        .max(120, "Conversation title must be at most 120 characters")
        .optional(),
});

const renameConversationSchema = z.object({
    title: z
        .string({ error: "Conversation title is required" })
        .trim()
        .min(1, "Conversation title is required")
        .max(120, "Conversation title must be at most 120 characters"),
});

const ragAskSchema = z.object({
    question: z
        .string({ error: "Question is required" })
        .trim()
        .min(1, "Question is required")
        .max(4000, "Question must be at most 4000 characters"),
    conversationId: idOrUuid,
    documentIds: z.array(idOrUuid).nullable().optional(),
    collection: z
        .string()
        .trim()
        .max(80, "Collection name must be at most 80 characters")
        .nullable()
        .optional(),
});

const semanticSearchSchema = z.object({
    question: z
        .string({ error: "Question is required" })
        .trim()
        .min(1, "Question is required")
        .max(2000, "Question must be at most 2000 characters"),
    documentIds: z.array(idOrUuid).nullable().optional(),
    collection: z
        .string()
        .trim()
        .max(80, "Collection name must be at most 80 characters")
        .nullable()
        .optional(),
});

module.exports = {
    registerSchema,
    loginSchema,
    createNoteSchema,
    updateDocumentSchema,
    createConversationSchema,
    renameConversationSchema,
    ragAskSchema,
    semanticSearchSchema,
};
