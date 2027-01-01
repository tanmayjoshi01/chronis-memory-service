
import {
    and,
    eq,
    gt,
    isNull,
    sql
} from "drizzle-orm";

import { db } from "../config/database.js";
import { sessions } from "../db/schema.js";

export type CreateSessionInput = {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
};

export type ActiveSession = {
    id: string;
    userId: string;
    expiresAt: Date;
    createdAt: Date;
};

/**
 * Creates a session using a pre-hashed token.
 * The original session token must never be stored.
 */
export async function createSession(
    input: CreateSessionInput
): Promise<ActiveSession> {
    const [session] = await db
        .insert(sessions)
        .values({
            userId: input.userId,
            tokenHash: input.tokenHash,
            expiresAt: input.expiresAt
        })
        .returning({
            id: sessions.id,
            userId: sessions.userId,
            expiresAt: sessions.expiresAt,
            createdAt: sessions.createdAt
        });

    if (!session) {
        throw new Error("Session creation returned no record.");
    }

    return session;
}

/**
 * Finds a session only if it is active and unexpired.
 * Uses PostgreSQL's current time rather than client time.
 */
export async function findActiveSession(
    tokenHash: string
): Promise<ActiveSession | null> {
    const [session] = await db
        .select({
            id: sessions.id,
            userId: sessions.userId,
            expiresAt: sessions.expiresAt,
            createdAt: sessions.createdAt
        })
        .from(sessions)
        .where(
            and(
                eq(sessions.tokenHash, tokenHash),
                isNull(sessions.revokedAt),
                gt(sessions.expiresAt, sql`now()`)
            )
        )
        .limit(1);

    return session ?? null;
}

/**
 * Revokes a specific session.
 * Already revoked sessions are left unchanged.
 */
export async function revokeSession(
    tokenHash: string
): Promise<boolean> {
    const result = await db
        .update(sessions)
        .set({
            revokedAt: sql`now()`
        })
        .where(
            and(
                eq(sessions.tokenHash, tokenHash),
                isNull(sessions.revokedAt)
            )
        )
        .returning({
            id: sessions.id
        });

    return result.length > 0;
}

/**
 * Revokes all currently active sessions belonging to a user.
 */
export async function revokeAllUserSessions(
    userId: string
): Promise<number> {
    const result = await db
        .update(sessions)
        .set({
            revokedAt: sql`now()`
        })
        .where(
            and(
                eq(sessions.userId, userId),
                isNull(sessions.revokedAt)
            )
        )
        .returning({
            id: sessions.id
        });

    return result.length;
}
