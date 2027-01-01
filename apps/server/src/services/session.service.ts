
import {
    generateSessionToken,
    hashSessionToken
} from "../utils/session-token.js";

import {
    createSession,
    findActiveSession,
    revokeSession
} from "../repositories/session.repository.js";

export const SESSION_DURATION_MS =
    7 * 24 * 60 * 60 * 1000;

// Creates a new authenticated session.
export async function createUserSession(
    userId: string
): Promise<{
    token: string;
    expiresAt: Date;
}> {
    const token = generateSessionToken();

    const tokenHash = hashSessionToken(token);

    const expiresAt = new Date(
        Date.now() + SESSION_DURATION_MS
    );

    await createSession({
        userId,
        tokenHash,
        expiresAt
    });

    return {
        token,
        expiresAt
    };
}

// Validates a presented session token.
export async function validateUserSession(
    token: string
) {
    if (!token || typeof token !== "string") {
        return null;
    }

    const tokenHash = hashSessionToken(token);

    return findActiveSession(tokenHash);
}

// Revokes a session.
export async function revokeUserSession(
    token: string
): Promise<boolean> {
    if (!token || typeof token !== "string") {
        return false;
    }

    const tokenHash = hashSessionToken(token);

    return revokeSession(tokenHash);
}
