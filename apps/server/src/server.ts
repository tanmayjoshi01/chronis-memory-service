
import { config } from "dotenv";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error) {
    throw new Error("Unable to load root .env file.");
}

if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is missing from root .env.");
}

const { default: app } = await import("./app.js");
const { closeDatabase } = await import("./config/database.js");
const { startExportWorker } = await import("./services/export.service.js");

const PORT = Number(process.env.PORT) || 5000;

const server = app.listen(PORT, () => {
    console.log(`Chronis API running on port ${PORT}`);
});

const exportWorker = startExportWorker();

let shuttingDown = false;

function shutdown(signal: string) {
    if (shuttingDown) return;

    shuttingDown = true;

    console.log(`${signal} received. Shutting down...`);

    server.close(async (error) => {
        try {
            await exportWorker.stop();
            await closeDatabase();

            if (error) {
                console.error("HTTP server shutdown failed.");
                process.exitCode = 1;
                return;
            }

            console.log("Server and database connections closed.");
        } catch {
            console.error("Database shutdown failed.");
            process.exitCode = 1;
        }
    });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
