
import express from "express";
import helmet from "helmet";
import cors from "cors";
import { checkDatabase } from "./config/database.js";

const app = express();

app.use(helmet());

app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

app.use(express.json({
    limit: "1mb"
}));

// Checks whether the Express process is running.
app.get("/health/live", (_req, res) => {
    res.status(200).json({
        status: "OK",
        service: "chronis-api",
        message: "Application is running"
    });
});

// Checks whether PostgreSQL is accessible.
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

export default app;
