import helmet from "helmet";
import cors from "cors";
import env from "../config/env.js";

const securityMiddleware = [
    helmet(),

    cors({
        origin: env.clientUrl,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "X-CSRF-Token",
        ],
        exposedHeaders: ["X-Request-ID"]
    })
]

export default securityMiddleware;