import { rateLimit } from "express-rate-limit";
import { HTTP_STATUS } from "../constants/http-status.js";

const globalRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,

    standardHeaders:"draft-7",
    legacyHeaders: false,

    skip: (req) => req.path === "api/v1/health" && req.method === "GET",

    handler: (req, res) => {
        req.log?.warn(
            { requestId: req.id },
            "API rate limit exceeded"
        )

        return res.status(HTTP_STATUS.TOO_MANY_REQUESTS).json({
            success: false,
            message: "Too many requests. Please try again later.",
            errors: [],
            requestId: req.id,
        })
    }
})

export default globalRateLimiter;