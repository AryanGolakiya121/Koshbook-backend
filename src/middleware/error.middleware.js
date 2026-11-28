import mongoose from "mongoose";
import { success, ZodError } from "zod";

import ApiError from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants/http-status.js";
import env from "../config/env.js";

const errorHandler = (err, req, res, next) => {
    let error = err;

    // Zod validation errors
    if (error instanceof ZodError) {
        error = new ApiError(
            HTTP_STATUS.BAD_REQUEST,
            "Validation failed",
            error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        )
    }

    // Invalid MongoDb ObjectId
    else if (error instanceof mongoose.Error.CastError) {
        error = new ApiError(HTTP_STATUS.BAD_REQUEST, "Invalid identifier")
    }

    // MongoDB duplicate key
    else if (error?.code === 11000) {
        error = new ApiError(
            HTTP_STATUS.CONFLICT,
            "A record with this value already exists"
        );
    }

    // MongoDB schema validation
    else if (error instanceof mongoose.Error.ValidationError) {
        error = new ApiError(HTTP_STATUS.BAD_REQUEST, "Datebase validation failed")
    }

    const isOperational = error instanceof ApiError;

    const statusCode = isOperational ? error.statusCode : HTTP_STATUS.INTERNAL_SERVER_ERROR;

    const message = isOperational ? error.message : "Internal server error";

    // Log unexpected errors on the server
    if (!isOperational) {
        // console.error("Unhandled API error:", err);
        req.log?.error(
            { err, requestId: req.id },
            "Unhandled API error"
        );

    }

    if (res.headersSent) {
        return next(err)
    }

    return res.status(statusCode).json({
        success: false,
        message,
        errors: isOperational ? error.errors : [],
        requestId: req.id,
        // ...(env.nodeEnv === "development" && { stack: error.stack})
    })
};

export default errorHandler;