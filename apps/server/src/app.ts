
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import { checkDatabase } from "./config/database.js";

import authRoutes from "./routes/auth.routes.js";
import deviceRoutes from "./routes/device.routes.js";

import { errorMiddleware } from "./middleware/error.middleware.js";

const app = express();

const frontendOrigin =
    process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

app.use(helmet());

app.use(cors({
    origin: frontendOrigin,
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "X-CSRF-Token",
        "Authorization"
    ]
}));

app.use(express.json({
    limit: "1mb"
}));

app.use(cookieParser());

app.get("/health/live", (_req, res) => {
    res.status(200).json({
        status: "OK",
        service: "chronis-api",
        message: "Application is running"
    });
});

app.get("/health/ready", async (_req, res) => {
    try {
        await checkDatabase();

        res.status(200).json({
            status: "READY",
            service: "chronis-api",
            database: "CONNECTED"
        });
    } catch {
        res.status(503).json({
            status: "NOT_READY",
            service: "chronis-api",
            database: "UNAVAILABLE"
        });
    }
});

app.use("/auth", authRoutes);

app.use("/devices", deviceRoutes);

app.use(errorMiddleware);

export default app;
