
import {
    beforeAll,
    afterAll,
    describe,
    it,
    expect
} from "vitest";

import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

// Load root environment before database initialization.
const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

// Import database modules after environment loading.
const repository = await import(
    "../src/repositories/user.repository.js"
);

const database = await import(
    "../src/config/database.js"
);

const schema = await import(
    "../src/db/schema.js"
);

const { eq } = await import("drizzle-orm");

const testEmail = `integration-${randomUUID()}@example.test`;

let createdUserId: string | undefined;

describe("User repository integration tests", () => {

    beforeAll(async () => {
        await database.checkDatabase();
    });

    it("creates a user in PostgreSQL", async () => {
        const user = await repository.createUser({
            email: testEmail,
            passwordHash: "test-hash-not-a-real-password",
            displayName: "Integration Test"
        });

        createdUserId = user.id;

        expect(user.id).toBeDefined();
        expect(user.email).toBe(testEmail);
        expect(user.displayName).toBe("Integration Test");
        expect(user.createdAt).toBeInstanceOf(Date);

        expect(user).not.toHaveProperty("passwordHash");
    });

    it("retrieves a user by UUID", async () => {
        expect(createdUserId).toBeDefined();

        const user = await repository.findUserById(
            createdUserId!
        );

        expect(user).not.toBeNull();
        expect(user?.email).toBe(testEmail);
    });

    it("retrieves a user by email", async () => {
        const user = await repository.findUserByEmail(testEmail);

        expect(user).not.toBeNull();
        expect(user?.id).toBe(createdUserId);
    });

    it("returns null for a nonexistent user", async () => {
        const user = await repository.findUserById(randomUUID());

        expect(user).toBeNull();
    });

    it("rejects duplicate email addresses", async () => {
        await expect(
            repository.createUser({
                email: testEmail,
                passwordHash: "another-test-hash"
            })
        ).rejects.toThrow();

        const original = await repository.findUserById(
            createdUserId!
        );

        expect(original).not.toBeNull();
        expect(original?.email).toBe(testEmail);
    });

    afterAll(async () => {
        try {
            if (createdUserId) {
                await database.db
                    .delete(schema.users)
                    .where(eq(schema.users.id, createdUserId));
            }
        } finally {
            await database.closeDatabase();
        }
    });
});
