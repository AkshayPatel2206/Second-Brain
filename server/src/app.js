const express = require("express");
const cors = require("cors");
const { pool } = require("./config/db");
const cookieParser = require("cookie-parser");


const app = express();

app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true,
    })
);
const authRoutes = require("./routes/auth.routes");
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

module.exports = app;