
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

// Load environment before importing database-dependent modules.
const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

// Import modules after environment initialization.
const sessionService = await import(
    "../src/services/session.service.js"
);

const sessionRepository = await import(
    "../src/repositories/session.repository.js"
);

const userRepository = await import(
    "../src/repositories/user.repository.js"
);

const database = await import(
    "../src/config/database.js"
);

const schema = await import("../src/db/schema.js");

const {
    hashSessionToken
} = await import("../src/utils/session-token.js");

const { eq } = await import("drizzle-orm");

const testEmail = `session-service-${randomUUID()}@example.test`;

const SESSION_DURATION_MS =
    7 * 24 * 60 * 60 * 1000;

let userId: string | undefined;
let primaryToken: string | undefined;
let secondaryToken: string | undefined;

describe("Session service integration tests", () => {

    beforeAll(async () => {
        await database.checkDatabase();

        const user = await userRepository.createUser({
            email: testEmail,
            passwordHash: "test-only-password-hash"
        });

        userId = user.id;
    });

    it("creates a user session", async () => {
        const result = await sessionService.createUserSession(
            userId!
        );

        primaryToken = result.token;

        expect(primaryToken).toBeDefined();
        expect(typeof primaryToken).toBe("string");
        expect(primaryToken).toHaveLength(43);
        expect(result.expiresAt).toBeInstanceOf(Date);
    });

    it("sets session expiration approximately seven days ahead", async () => {
        const session = await sessionService.validateUserSession(
            primaryToken!
        );

        expect(session).not.toBeNull();

        const remainingTime =
            session!.expiresAt.getTime() - Date.now();

        expect(remainingTime).toBeGreaterThan(
            SESSION_DURATION_MS - 10000
        );

        expect(remainingTime).toBeLessThanOrEqual(
            SESSION_DURATION_MS
        );
    });

    it("stores only the hashed token in PostgreSQL", async () => {
        const tokenHash = hashSessionToken(primaryToken!);

        const rows = await database.db
            .select({
                tokenHash: schema.sessions.tokenHash
            })
            .from(schema.sessions)
            .where(eq(schema.sessions.tokenHash, tokenHash));

        expect(rows).toHaveLength(1);
        expect(rows[0].tokenHash).toBe(tokenHash);
        expect(rows[0].tokenHash).not.toBe(primaryToken);
    });

    it("validates a correct session token", async () => {
        const session = await sessionService.validateUserSession(
            primaryToken!
        );

        expect(session).not.toBeNull();
        expect(session?.userId).toBe(userId);
    });

    it("rejects an invalid session token", async () => {
        const session = await sessionService.validateUserSession(
            "invalid-session-token"
        );

        expect(session).toBeNull();
    });

    it("rejects an empty session token", async () => {
        const session = await sessionService.validateUserSession("");

        expect(session).toBeNull();
    });

    it("revokes a session and rejects subsequent validation", async () => {
        const revoked = await sessionService.revokeUserSession(
            primaryToken!
        );

        expect(revoked).toBe(true);

        const session = await sessionService.validateUserSession(
            primaryToken!
        );

        expect(session).toBeNull();
    });

    it("does not revoke an already revoked session twice", async () => {
        const revoked = await sessionService.revokeUserSession(
            primaryToken!
        );

        expect(revoked).toBe(false);
    });

    it("keeps independently created sessions separate", async () => {
        const first = await sessionService.createUserSession(userId!);
        const second = await sessionService.createUserSession(userId!);

        secondaryToken = second.token;

        expect(first.token).not.toBe(second.token);

        const firstRevoked =
            await sessionService.revokeUserSession(first.token);

        expect(firstRevoked).toBe(true);

        const firstSession =
            await sessionService.validateUserSession(first.token);

        const secondSession =
            await sessionService.validateUserSession(second.token);

        expect(firstSession).toBeNull();
        expect(secondSession).not.toBeNull();
        expect(secondSession?.userId).toBe(userId);
    });

    afterAll(async () => {
        try {
            if (userId) {
                // ON DELETE CASCADE removes all test sessions.
                await database.db
                    .delete(schema.users)
                    .where(eq(schema.users.id, userId));
            }
        } finally {
            await database.closeDatabase();
        }
    });
});
