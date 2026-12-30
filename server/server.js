const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });
const app = require("./src/app");
const { connectDB } = require("./src/config/db");
const {
    recoverPendingDocuments
} = require("./src/services/ingestionWorker");

const PORT = process.env.PORT || 4000;


const startServer = async () => {
    try {
        await connectDB();
        await recoverPendingDocuments();

        app.listen(PORT, () => {
            console.log(`Server is running on ${PORT}`);
        });
    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
};

startServer();