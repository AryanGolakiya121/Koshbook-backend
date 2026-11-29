import env from "./config/env.js";
import app from "./app.js";
import logger from "./config/logger.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
// import { conectRedis, disconnectRedis } from "./config/redis.js"

const PORT = env.port;

let server;
let isShuttingDown = false;

const startServer = async () => {
    try {

        await connectDatabase(env.mongoUri);

        // await conectRedis();

        server = app.listen(PORT, "0.0.0.0", () => {
            // console.log(`Server is running on port ${PORT}`)
            logger.info(
                { port: env.port },
                "Koshbook server started"
            );
        })

        server.on("error", (error) => {
            console.error("HTTP server error:", error);
            process.exitCode = 1;
            void gracefulShutdown("SERVER_ERROR")
        })
    } catch (error) {
        // console.log("Server startup failed: ",error.message)
        logger.error(
            { err: error },
            "Server startup failed"
        );
        process.exitCode = 1;

        try {
            await disconnectDatabase();
        } catch (disconnectError) {
            console.error("Startup cleanup failed:", disconnectError);
        }
    }
}

const gracefulShutdown = async (signal) => {

    if (isShuttingDown) return;
    isShuttingDown = true;
    // console.log(`${signal} received. Shutting down gracefully...`);
    logger.info(
        { signal },
        "Shutting down gracefully"
    );

    if (server) {
        server.close(async () => {
            // await disconnectRedis(); 
            await disconnectDatabase();
            console.log("HTTP server closed");
            process.exit(process.exitCode || 0);
        });
    } else {
        await disconnectDatabase()
        process.exit(process.exitCode || 0);
    }
}

process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"))

startServer();