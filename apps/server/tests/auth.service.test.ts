
import {
    describe,
    it,
    expect,
    afterAll
} from "vitest";

import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

// Load the root environment before importing database modules.
const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

// Import database-dependent modules only after loading .env.
const {
    registerUser,
    EmailAlreadyRegisteredError
} = await import("../src/services/auth.service.js");

const {
    findUserByEmail
} = await import("../src/repositories/user.repository.js");

const database = await import("../src/config/database.js");
const schema = await import("../src/db/schema.js");

const { eq } = await import("drizzle-orm");

const email = `register-${randomUUID()}@example.test`;

describe("Registration service integration tests", () => {

    it("registers a new user successfully", async () => {
        const user = await registerUser({
            email: email.toUpperCase(),
            password: "Chronis-Secure-123!",
            displayName: "Registration Test"
        });

        expect(user.email).toBe(email);
        expect(user.displayName).toBe("Registration Test");

        expect(user).not.toHaveProperty("passwordHash");

        const storedUser = await findUserByEmail(email);

        expect(storedUser).not.toBeNull();
        expect(storedUser?.id).toBe(user.id);
    });

    it("rejects an already registered email", async () => {
        await expect(
            registerUser({
                email,
                password: "Another-Secure-Password-123!"
            })
        ).rejects.toBeInstanceOf(
            EmailAlreadyRegisteredError
        );
    });

    it("rejects invalid registration input", async () => {
        await expect(
            registerUser({
                email: "invalid-email",
                password: "short"
            })
        ).rejects.toThrow();
    });

    afterAll(async () => {
        try {
            await database.db
                .delete(schema.users)
                .where(eq(schema.users.email, email));
        } finally {
            await database.closeDatabase();
        }
    });
});
