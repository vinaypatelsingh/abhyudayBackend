import dotenv from "dotenv";

// Ensure dotenv is configured so process.env has the variables loaded
dotenv.config();

export const ENV = {
    PORT: process.env.PORT || 5000,
    MONGO_URI: process.env.MONGO_URI || "",
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
};
