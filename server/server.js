import mongoose from "mongoose";
import app from "./app.js";
import connect from "./src/config/database.js";
import releaseExpiredHoldsJob from "./src/jobs/releaseExpiredHolds.job.js";
import http from "http";
import { initSocket, closeSocket } from "./src/config/socket.js";

const PORT = process.env.PORT || 5000;

let server;
let holdCleanupTask;

const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down...`);

    // Ép thoát nếu quá 10 giây vẫn chưa đóng xong
    const forceExit = setTimeout(() => {
        console.error("Shutdown timed out, forcing exit");
        process.exit(1);
    }, 10_000);
    forceExit.unref();

    try {
        holdCleanupTask?.stop();
        closeSocket(); // ngắt websocket TRƯỚC, nếu không server.close() không bao giờ xong

        if (server) {
            await new Promise((resolve, reject) =>
                server.close((err) => (err ? reject(err) : resolve()))
            );
        }

        await mongoose.connection.close();
        process.exit(0);
    } 
    catch (error) {
        console.error("Error during shutdown:", error);
        process.exit(1);
    }
};

const startServer = async () => {
    try {
        if (!(process.env.ACCESS_TOKEN_SECRET || process.env.JWT_SECRET)) {
            throw new Error("Missing ACCESS_TOKEN_SECRET environment variable");
        }
        if (!process.env.REFRESH_TOKEN_SECRET) {
            throw new Error("Missing REFRESH_TOKEN_SECRET environment variable");
        }

        await connect();

        const origins = (process.env.CLIENT_ORIGIN || "http://localhost:5173").split(",").map((o) => o.trim()).filter(Boolean);
        server = http.createServer(app);
        initSocket(server, origins);
        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });

        // Đặt RUN_CRON=false ở các instance phụ khi chạy nhiều instance
        if (process.env.RUN_CRON !== "false") {
            holdCleanupTask = releaseExpiredHoldsJob();
            console.log("Hold cleanup job started");
        }
    } catch (error) {
        console.error("Failed to start server:", error);
        process.exit(1);
    }
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
    console.error("Unhandled rejection:", reason);
});
process.on("uncaughtException", (error) => {
    console.error("Uncaught exception:", error);
    shutdown("uncaughtException");
});

startServer();