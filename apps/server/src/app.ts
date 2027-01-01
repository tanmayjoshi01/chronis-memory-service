
import express from "express";
import helmet from "helmet";
import cors from "cors";

const app = express();

app.use(helmet());

app.use(
    cors({
        origin: "http://localhost:5173",
        credentials: true
    })
);

app.use(express.json({
    limit: "1mb"
}));

app.get("/health/live", (_req, res) => {
    res.status(200).json({
        status: "OK",
        service: "chronis-api",
        message: "Application is running"
    });
});

export default app;
