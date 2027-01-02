const express = require("express");
const cors = require("cors");
const { pool } = require("./config/db");
const cookieParser = require("cookie-parser");
const multer = require("multer");
const app = express();
const helmet = require("helmet");

const {
    aiLimiter,
    apiLimiter,
} = require("./middleware/rateLimitMiddleware");

const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";
app.use(
    cors({
        origin: allowedOrigin,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.options(/.*/, cors({
    origin: allowedOrigin,
    credentials: true
}));

app.use(
    helmet({
        crossOriginResourcePolicy: {
            policy: "cross-origin",
        },

        contentSecurityPolicy: {
            directives: {
                ...helmet.contentSecurityPolicy.getDefaultDirectives(),
                "frame-ancestors": ["'self'", allowedOrigin],
            },
        },

        xFrameOptions: false,
    })
);
app.use("/api", apiLimiter);

const authRoutes = require("./routes/auth.routes");
const documentRoutes = require("./routes/documentRoutes");
const searchRoutes = require("./routes/searchRoutes");
const ragRoutes = require("./routes/ragRoutes");
const conversationRoutes = require("./routes/conversationRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");


app.use(express.json());
app.use(cookieParser());

app.get("/api/health", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            success: true,
            message: "Second Brain API is running",
            database: "connected",
            time: result.rows[0].now,
        });
    } catch (error) {
        console.error("Database error:", error);

        res.status(500).json({
            success: false,
            message: "Database connection failed",
        });
    }
});


app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/search", aiLimiter, searchRoutes);
app.use("/api/rag", aiLimiter, ragRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/analytics", analyticsRoutes);

app.use((err, req, res, next) => {
    // errors from Multer itself, such as a file that is too large
    if (err instanceof multer.MulterError) {
        const message = err.code === "LIMIT_FILE_SIZE"
            ? "File exceeds 5MB limit"
            : err.message;

        return res.status(400).json({ success: false, message });
    }

    // error from your fileFilter (wrong file type)
    if (err.message?.startsWith("Only PDF")) {
        return res.status(400).json({ success: false, message: err.message });
    }

    // any other error
    console.error(err);
    return res.status(err.status || 500).json({
        success: false,
        message: "Something went wrong"
    });
});
module.exports = app;