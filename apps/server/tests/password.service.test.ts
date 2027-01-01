
import { describe, it, expect } from "vitest";
import {
    hashPassword,
    verifyPassword
} from "../src/services/password.service.js";

describe("Password service", () => {
    it("creates an Argon2id password hash", async () => {
        const password = "Chronis-Test-Password-123!";

        const hash = await hashPassword(password);

        expect(hash).toContain("$argon2id$");
        expect(hash).not.toBe(password);
    });

    it("verifies the correct password", async () => {
        const password = "Chronis-Test-Password-123!";

        const hash = await hashPassword(password);

        await expect(
            verifyPassword(password, hash)
        ).resolves.toBe(true);
    });

    it("rejects an incorrect password", async () => {
        const hash = await hashPassword(
            "Chronis-Test-Password-123!"
        );

        await expect(
            verifyPassword("Wrong-Password", hash)
        ).resolves.toBe(false);
    });

    it("generates different hashes for the same password", async () => {
        const password = "Chronis-Test-Password-123!";

        const hash1 = await hashPassword(password);
        const hash2 = await hashPassword(password);

        expect(hash1).not.toBe(hash2);

        await expect(
            verifyPassword(password, hash1)
        ).resolves.toBe(true);

        await expect(
            verifyPassword(password, hash2)
        ).resolves.toBe(true);
    });

    it("rejects malformed password hashes", async () => {
        await expect(
            verifyPassword("some-password", "invalid-hash")
        ).resolves.toBe(false);
    });
});
