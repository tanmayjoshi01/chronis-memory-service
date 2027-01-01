
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
    throw new Error("DATABASE_URL is not configured.");
}

export const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000
});

export const db = drizzle({
    client: pool
});

export async function checkDatabase(): Promise<void> {
    await pool.query("SELECT 1");
}

export async function closeDatabase(): Promise<void> {
    await pool.end();
}
