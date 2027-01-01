
import {
    describe,
    it,
    expect,
    beforeAll,
    afterAll
} from "vitest";

import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

// Import database-dependent modules after environment loading.
const authService = await import(
    "../src/services/auth.service.js"
);

const passwordService = await import(
    "../src/services/password.service.js"
);

const userRepository = await import(
    "../src/repositories/user.repository.js"
);

const database = await import(
    "../src/config/database.js"
);

const schema = await import("../src/db/schema.js");

const { hashSessionToken } = await import(
    "../src/utils/session-token.js"
);

const { eq } = await import("drizzle-orm");

const email = `login-${randomUUID()}@example.test`;
const password = "Chronis-Login-Password-123!";

let userId: string | undefined;

describe("Login service integration tests", () => {

    beforeAll(async () => {
        await database.checkDatabase();

        const passwordHash =
            await passwordService.hashPassword(password);

        const user = await userRepository.createUser({
            email,
            passwordHash,
            displayName: "Login Test"
        });

        userId = user.id;
    });

    it("logs in with correct credentials", async () => {
        const result = await authService.loginUser({
            email,
            password
        });

        expect(result.user.id).toBe(userId);
        expect(result.user.email).toBe(email);
        expect(result.token).toHaveLength(43);
        expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it("rejects an incorrect password", async () => {
        await expect(
            authService.loginUser({
                email,
                password: "Wrong-Password-123!"
            })
        ).rejects.toBeInstanceOf(
            authService.InvalidCredentialsError
        );
    });

    it("rejects an unknown email", async () => {
        await expect(
            authService.loginUser({
                email: `unknown-${randomUUID()}@example.test`,
                password
            })
        ).rejects.toBeInstanceOf(
            authService.InvalidCredentialsError
        );
    });

    it("normalizes email during login", async () => {
        const result = await authService.loginUser({
            email: email.toUpperCase(),
            password
        });

        expect(result.user.email).toBe(email);
    });

    it("creates a session without exposing password hash", async () => {
        const result = await authService.loginUser({
            email,
            password
        });

        expect(result.user).not.toHaveProperty("passwordHash");

        const tokenHash = hashSessionToken(result.token);

        const storedSessions = await database.db
            .select({
                tokenHash: schema.sessions.tokenHash,
                userId: schema.sessions.userId
            })
            .from(schema.sessions)
            .where(eq(schema.sessions.tokenHash, tokenHash));

        expect(storedSessions).toHaveLength(1);
        expect(storedSessions[0].userId).toBe(userId);
        expect(storedSessions[0].tokenHash).not.toBe(result.token);
    });

    afterAll(async () => {
        try {
            if (userId) {
                // Removes the test user and its sessions.
                await database.db
                    .delete(schema.users)
                    .where(eq(schema.users.id, userId));
            }
        } finally {
            await database.closeDatabase();
        }
    });
});
