import { HTTP_STATUS } from "../constants/http-status.js";


class ApiError extends Error {
    constructor(
        statusCode = HTTP_STATUS.INTERNAL_SERVER_ERROR,
        message = "Internal server error",
        errors = []
    ) {
        super(message);

        this.name = "ApiError";
        this.statusCode = statusCode;
        this.success = false;
        this.errors = errors;

        Error.captureStackTrace?.(this, this.constructor)
    }
}

export default ApiError;