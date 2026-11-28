import pino from "pino";
import env from "../config/env.js";


const isDevelopment = env.nodeEnv === "development";

const logger = pino({
    level: isDevelopment ? "debug" : "info",

    base: {
        application: "koshbook-backend",
        environment: env.nodeEnv,
    },

    timestamp: pino.stdTimeFunctions.isoTime,
    redact: {
        paths: [
            "req.headers.authorization",
            "req.headers.cookie",
            "res.headers['set-cookie']",
            "password",
            "token",
            "accessToken",
            "refreshToken",
            "*.password",
            "*.token",
        ],
        censor: "[REDACTED]",
    },
    ...(isDevelopment && {
        transport: {
            target: "pino-pretty",
            options: {
                colorize: true,
                translateTime: "SYS:standard",
                ignore: "pid,hostname",
            }
        }
    })
})

export default logger;