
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

// Load root environment before importing database modules.
const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

// Import dependencies after loading environment.
const repository = await import(
    "../src/repositories/session.repository.js"
);

const database = await import(
    "../src/config/database.js"
);

const userRepository = await import(
    "../src/repositories/user.repository.js"
);

const userSchema = await import("../src/db/schema.js");

const {
    hashSessionToken,
    generateSessionToken
} = await import("../src/utils/session-token.js");

const { eq } = await import("drizzle-orm");

// Unique email for every test execution.
const testEmail = `session-${randomUUID()}@example.test`;

let userId: string | undefined;
let sessionHash: string | undefined;

describe("Session repository integration tests", () => {

    beforeAll(async () => {
        await database.checkDatabase();

        const user = await userRepository.createUser({
            email: testEmail,
            passwordHash: "test-only-password-hash"
        });

        userId = user.id;
    });

    it("creates a session", async () => {
        const token = generateSessionToken();

        sessionHash = hashSessionToken(token);

        const session = await repository.createSession({
            userId: userId!,
            tokenHash: sessionHash,
            expiresAt: new Date(
                Date.now() + 60 * 60 * 1000
            )
        });

        expect(session.id).toBeDefined();
        expect(session.userId).toBe(userId);
        expect(sessionHash).not.toBe(token);
    });

    it("finds an active session", async () => {
        const session = await repository.findActiveSession(
            sessionHash!
        );

        expect(session).not.toBeNull();
        expect(session?.userId).toBe(userId);
    });

    it("does not find a nonexistent session", async () => {
        const result = await repository.findActiveSession(
            hashSessionToken(generateSessionToken())
        );

        expect(result).toBeNull();
    });

    it("revokes an active session", async () => {
        const result = await repository.revokeSession(
            sessionHash!
        );

        expect(result).toBe(true);

        const session = await repository.findActiveSession(
            sessionHash!
        );

        expect(session).toBeNull();
    });

    it("does not revoke an already revoked session twice", async () => {
        const result = await repository.revokeSession(
            sessionHash!
        );

        expect(result).toBe(false);
    });

    it("does not find an expired session", async () => {
        const expiredTokenHash = hashSessionToken(
            generateSessionToken()
        );

        await repository.createSession({
            userId: userId!,
            tokenHash: expiredTokenHash,
            expiresAt: new Date(
                Date.now() - 60 * 1000
            )
        });

        const result = await repository.findActiveSession(
            expiredTokenHash
        );

        expect(result).toBeNull();
    });

    it("revokes all sessions for a user", async () => {
        const tokenHash = hashSessionToken(
            generateSessionToken()
        );

        await repository.createSession({
            userId: userId!,
            tokenHash,
            expiresAt: new Date(
                Date.now() + 60 * 60 * 1000
            )
        });

        const revokedCount =
            await repository.revokeAllUserSessions(userId!);

        expect(revokedCount).toBeGreaterThanOrEqual(1);

        const session = await repository.findActiveSession(
            tokenHash
        );

        expect(session).toBeNull();
    });

    afterAll(async () => {
        try {
            if (userId) {
                // ON DELETE CASCADE also removes associated sessions.
                await database.db
                    .delete(userSchema.users)
                    .where(eq(userSchema.users.id, userId));
            }
        } finally {
            await database.closeDatabase();
        }
    });
});
