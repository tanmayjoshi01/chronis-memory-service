
import { defineConfig } from "drizzle-kit";
import { config } from "dotenv";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(
    new URL("../../.env", import.meta.url)
);

const envResult = config({
    path: envPath
});

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Database environment is not configured.");
}

export default defineConfig({
    dialect: "postgresql",
    schema: "./src/db/schema.ts",
    out: "./drizzle",
    dbCredentials: {
        url: process.env.DATABASE_URL
    },
    strict: true,
    verbose: true
});
