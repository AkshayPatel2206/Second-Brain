const express = require("express");
const cors = require("cors");

const app = express();

app.use(
    cors({
        origin:"http://localhost:5173",
        creadentials:true,
    })
)

app.use(express.json())

app.get("/api/health",(req,res) =>{
    res.json({
        success:true,
        message:"Second Brain API is running...",
    })
})

module.exports = app