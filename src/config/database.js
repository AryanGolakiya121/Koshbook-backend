import mongoose from "mongoose";
import logger from "./logger.js";


const connectDatabase = async (mongoUri) => {
    try {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
        // console.log("MongoDB connected successfully");
        logger.info("MongoDB connected successfully")
    } catch (error) {
        console.log("MongoDB connection failed₹; ",error.message);
        throw error
    }
}

const disconnectDatabase = async () => {
    try {
        await mongoose.disconnect();
        logger.info("MongoDB disconnected successfully")
    } catch (error) {
        console.log("MongoDB disconnection failed:", error.message);
    }
}


export {
    connectDatabase,
    disconnectDatabase
}