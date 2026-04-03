import mongoose from "mongoose";
import dotenv from "dotenv";
import { ENV } from "./env";
dotenv.config();

export const connectDB = async () => {
    try {
        await mongoose.connect(ENV.MONGO_URI);
        console.log("MongoDB connected");
    } catch (error) {
        console.log("MongoDB connection error:", error);
    }
};

// module.exports = connectDB;
