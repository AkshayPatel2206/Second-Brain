const express = require("express");
const cors = require("cors");
const { pool } = require("./config/db");
const cookieParser = require("cookie-parser");

const app = express();

app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"]
    })
);

app.options(/.*/, cors({
    origin: "http://localhost:5173",
    credentials: true
}));
const authRoutes = require("./routes/auth.routes");
const documentRoutes = require("./routes/documentRoutes");
const searchRoutes = require("./routes/searchRoutes");
const ragRoutes = require("./routes/ragRoutes");
const conversationRoutes = require("./routes/conversationRoutes");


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
app.use("/api/search", searchRoutes);
app.use("/api/rag", ragRoutes);
app.use("/api/conversations", conversationRoutes);
module.exports = app;