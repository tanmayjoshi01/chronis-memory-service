
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";

import { checkDatabase } from "./config/database.js";
import authRoutes from "./routes/auth.routes.js";
import { errorMiddleware } from "./middleware/error.middleware.js";

const app = express();

const frontendOrigin =
    process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

// Security headers.
app.use(helmet());

// Restrict browser access to the configured frontend.
app.use(cors({
    origin: frontendOrigin,
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "X-CSRF-Token"
    ]
}));

// Request parsing.
app.use(express.json({
    limit: "1mb"
}));

app.use(cookieParser());

// Liveness check.
app.get("/health/live", (_req, res) => {
    res.status(200).json({
        status: "OK",
        service: "chronis-api",
        message: "Application is running"
    });
});

// Database readiness check.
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

// Authentication routes.
app.use("/auth", authRoutes);

// Central error handling must be registered last.
app.use(errorMiddleware);

export default app;
