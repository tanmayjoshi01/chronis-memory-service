
import { describe, it, expect } from "vitest";

import {
    generateSessionToken,
    hashSessionToken
} from "../src/utils/session-token.js";

describe("Session token utility", () => {

    it("generates a 43-character base64url token", () => {
        const token = generateSessionToken();

        expect(token).toHaveLength(43);
        expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it("generates different tokens", () => {
        const token1 = generateSessionToken();
        const token2 = generateSessionToken();

        expect(token1).not.toBe(token2);
    });

    it("generates a SHA-256 hexadecimal hash", () => {
        const hash = hashSessionToken("test-session-token");

        expect(hash).toHaveLength(64);
        expect(hash).toMatch(/^[a-f0-9]+$/);
    });

    it("produces the same hash for the same token", () => {
        const token = "test-session-token";

        expect(hashSessionToken(token))
            .toBe(hashSessionToken(token));
    });

    it("produces different hashes for different tokens", () => {
        expect(hashSessionToken("token-one"))
            .not.toBe(hashSessionToken("token-two"));
    });

    it("does not return the original token as its hash", () => {
        const token = generateSessionToken();
        const hash = hashSessionToken(token);

        expect(hash).not.toBe(token);
    });
});
