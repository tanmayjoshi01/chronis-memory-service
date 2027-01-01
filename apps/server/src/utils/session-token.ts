
import {
    createHash,
    randomBytes
} from "node:crypto";

/**
 * Generates a cryptographically secure session token.
 *
 * 32 random bytes = 256 bits of entropy.
 * Base64url produces a 43-character token.
 */
export function generateSessionToken(): string {
    return randomBytes(32).toString("base64url");
}

/**
 * Creates a SHA-256 hash of a session token.
 *
 * Only this hash should be persisted in PostgreSQL.
 */
export function hashSessionToken(token: string): string {
    return createHash("sha256")
        .update(token, "utf8")
        .digest("hex");
}
