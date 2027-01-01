
import "dotenv/config";
import app from "./app.js";

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
    console.log(`Chronis API running on port ${PORT}`);
});

function shutdown(signal: string) {
    console.log(`${signal} received. Shutting down...`);

    server.close((error) => {
        if (error) {
            console.error("Server shutdown failed.");
            process.exitCode = 1;
            return;
        }

        console.log("Server stopped.");
    });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
