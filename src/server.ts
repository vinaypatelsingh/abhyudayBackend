import dotenv from "dotenv";
dotenv.config();
import dns from "dns";
dns.setServers(["1.1.1.1","8.8.8.8"]);
import app from "./app";
import { connectDB } from "./config/db";

// Initialize DB and starts server
const startup = async () => {
    try {
        await connectDB();
        
        const PORT = process.env.PORT || 5000;
        app.listen(PORT, () => {
            console.log("Server running on port " + PORT);
        });
    } catch (err) {
        console.error("Startup failed:", err);
        process.exit(1);
    }
};

startup();
