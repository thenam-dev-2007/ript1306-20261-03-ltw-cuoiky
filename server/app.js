import dotenv from "dotenv";
dotenv.config();
import express from "express";
// import "express-async-errors"; // chỉ bỏ comment nếu dùng Express 4
import cors from "cors";
import cookieParser from "cookie-parser";
import routes from "./src/routes/index.route.js";
import logger from "./src/middlewares/logger.js";
import notFound from "./src/middlewares/notFound.js";
import errorHandler from "./src/middlewares/errorHandler.js";
import { globalLimiter } from "./src/middlewares/rateLimiter.js";

const app = express();

const allowedOrigins = (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

app.use(cors({
    credentials: true,
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
            return;
        }
        const error = new Error("Origin is not allowed by CORS");
        error.status = 403;
        callback(error);
    },
}));

app.use("/api", globalLimiter);
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());

app.use(logger);

app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok", message: "Thành công" });
});

routes(app);
app.use(notFound);
app.use(errorHandler);

export default app;