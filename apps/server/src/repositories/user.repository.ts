
import { eq } from "drizzle-orm";

import { db } from "../config/database.js";
import { users } from "../db/schema.js";

// Input type for creating a user.
// PostgreSQL generates the ID and creation timestamp.
export type CreateUserInput = {
    email: string;
    passwordHash: string;
    displayName?: string | null;
};

// Public user representation.
// Password hashes are deliberately excluded.
export type PublicUser = {
    id: string;
    email: string;
    displayName: string | null;
    createdAt: Date;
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

// Find a user using their UUID.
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

// Find a user using their email address.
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
