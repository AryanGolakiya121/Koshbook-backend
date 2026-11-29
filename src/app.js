import env from "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import logger  from "./config/logger.js";
import securityMiddleware from "./middleware/security.middleware.js";
import requestId from "./middleware/request-id.middleware.js";
import globalRateLimiter from "./middleware/rate-limit.middleware.js";
import { HTTP_STATUS } from "./constants/http-status.js";
import notFound from "./middleware/not-found.middleware.js";
import errorHandler from "./middleware/error.middleware.js";
import authRoutes from "./routes/auth.routes.js";
import accountRoutes from "./routes/account.route.js";
import transactionRoutes from "./routes/transaction.route.js";
import bankRoutes from "./routes/bank.route.js";
import dashboardRoutes from "./routes/dashboard.routes.js";

const app = express();

// Trust Render reverse proxy
if (env.nodeEnv === "production") {
    app.set("trust proxy", 1);
}

// Disable Express identification header
app.disable("x-powered-by")

// 1. Generate a unique request ID
app.use(requestId);

// 2. Structured HTTP logging
app.use(
    pinoHttp({
        logger,
        genReqId: (req) => req.id,

        serializers: {
            req: (req) => ({
                id: req.id,
                method: req.method,
                path: req.url?.split("?")[0],
            }),
            res: (res) => ({
                statusCode: res.statusCode,
            }),
        },
        customLevels: (req, res, err) => {
            if (err || res.statusCode >= 500) {
                return "error";
            }
            if (res.statusCode >= 400) {
                return "warn";
            }
            return "info";
        }
    })
);

// 3. Security headers and CORS
app.use(...securityMiddleware);

// 4. Global API rate limiting
app.use(globalRateLimiter);

// 5. Body parsers
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));

// 6. cookie parser
app.use(cookieParser());

// 7. Health API
app.get("/api/v1/health", (req, res) => {
    res.status(HTTP_STATUS.OK).json({
        success: true,
        message: "Koshbook API is running",
        data: {
            status: "healthy",
            timestamp: new Date().toISOString(),
        }
    })
})

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/account", accountRoutes);
app.use("/api/v1/transaction", transactionRoutes);
app.use("/api/v1/bank", bankRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);

// 8. Handle unknown routes
app.use(notFound)


// 9. Global error handler (must be at last)
app.use(errorHandler);

export default app;
