
import { describe, it, expect } from "vitest";
import { registerSchema } from "../src/validators/auth.validator.js";

describe("Registration validation", () => {
    it("accepts valid registration details", () => {
        const result = registerSchema.safeParse({
            email: "Tanmay@example.com",
            password: "Chronis-Secure-123!",
            displayName: "Tanmay"
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data.email).toBe("tanmay@example.com");
        }
    });

    it("normalizes email to lowercase", () => {
        const result = registerSchema.safeParse({
            email: "USER@EXAMPLE.COM",
            password: "Chronis-Secure-123!"
        });

        expect(result.success).toBe(true);

        if (result.success) {
            expect(result.data.email).toBe("user@example.com");
        }
    });

    it("rejects invalid email addresses", () => {
        const result = registerSchema.safeParse({
            email: "invalid-email",
            password: "Chronis-Secure-123!"
        });

        expect(result.success).toBe(false);
    });

    it("rejects passwords shorter than 12 characters", () => {
        const result = registerSchema.safeParse({
            email: "user@example.com",
            password: "short"
        });

        expect(result.success).toBe(false);
    });

    it("rejects passwords exceeding 128 characters", () => {
        const result = registerSchema.safeParse({
            email: "user@example.com",
            password: "A".repeat(129)
        });

        expect(result.success).toBe(false);
    });

    it("accepts an omitted display name", () => {
        const result = registerSchema.safeParse({
            email: "user@example.com",
            password: "Chronis-Secure-123!"
        });

        expect(result.success).toBe(true);
    });
});
