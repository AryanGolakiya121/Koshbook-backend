import ApiError from "../utils/ApiError.js";
import { HTTP_STATUS } from "../constants/http-status.js";

const notFound = (req, res, next) => {
    next(
        new ApiError(HTTP_STATUS.NOT_FOUND, `Route not found: ${req.method} ${req.path}`)
    )
}

export default notFound;