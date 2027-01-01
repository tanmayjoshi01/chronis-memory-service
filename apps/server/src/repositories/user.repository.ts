
import { eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { users } from "../db/schema.js";

export type CreateUserInput = {
    email: string;
    passwordHash: string;
    displayName?: string | null;
};

export type PublicUser = {
    id: string;
    email: string;
    displayName: string | null;
    createdAt: Date;
};

// Internal authentication representation.
// Never return this object directly through an API.
export type UserCredentials = PublicUser & {
    passwordHash: string;
};

// Create a new user.
export async function createUser(
    input: CreateUserInput
): Promise<PublicUser> {
    const [user] = await db
        .insert(users)
        .values({
            email: input.email,
            passwordHash: input.passwordHash,
            displayName: input.displayName ?? null
        })
        .returning({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            createdAt: users.createdAt
        });

    if (!user) {
        throw new Error("User creation returned no record.");
    }

    return user;
}

// Find a public user using UUID.
export async function findUserById(
    id: string
): Promise<PublicUser | null> {
    const [user] = await db
        .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            createdAt: users.createdAt
        })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

    return user ?? null;
}

// Find a public user using email.
export async function findUserByEmail(
    email: string
): Promise<PublicUser | null> {
    const [user] = await db
        .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            createdAt: users.createdAt
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

    return user ?? null;
}

// Internal lookup for password verification.
export async function findUserCredentialsByEmail(
    email: string
): Promise<UserCredentials | null> {
    const [user] = await db
        .select({
            id: users.id,
            email: users.email,
            displayName: users.displayName,
            createdAt: users.createdAt,
            passwordHash: users.passwordHash
        })
        .from(users)
        .where(eq(users.email, email))
        .limit(1);

    return user ?? null;
}
