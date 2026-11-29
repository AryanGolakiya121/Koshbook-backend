import helmet from "helmet";
import cors from "cors";
import env from "../config/env.js";

const allowedOrigins = [
    "http://localhost:3000",
    env.clientUrl,
];


const securityMiddleware = [
    helmet(),

    cors({
        // origin: env.clientUrl,
        origin: (origin, callback) => {
            // Allow requests without an Origin header
            // (e.g. server-to-server requests)
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(new Error("Not allowed by CORS"));
        },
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