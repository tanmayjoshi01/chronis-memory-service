
import {
    registerSchema,
    loginSchema
} from "../validators/auth.validator.js";

import {
    createUser,
    findUserByEmail,
    findUserCredentialsByEmail,
    type PublicUser
} from "../repositories/user.repository.js";

import { hashPassword, verifyPassword } from "./password.service.js";

import { createUserSession } from "./session.service.js";

export class EmailAlreadyRegisteredError extends Error {
    constructor() {
        super("An account with this email already exists.");
        this.name = "EmailAlreadyRegisteredError";
    }
}

export class InvalidCredentialsError extends Error {
    constructor() {
        super("Invalid email or password.");
        this.name = "InvalidCredentialsError";
    }
}

// Registration.
export async function registerUser(
    input: unknown
): Promise<PublicUser> {
    const validatedInput = registerSchema.parse(input);

    const existingUser = await findUserByEmail(
        validatedInput.email
    );

    if (existingUser) {
        throw new EmailAlreadyRegisteredError();
    }

    const passwordHash = await hashPassword(
        validatedInput.password
    );

    try {
        return await createUser({
            email: validatedInput.email,
            passwordHash,
            displayName: validatedInput.displayName ?? null
        });
    } catch (error) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new EmailAlreadyRegisteredError();
        }

        throw error;
    }
}

// Login.
export async function loginUser(
    input: unknown
): Promise<{
    user: PublicUser;
    token: string;
    expiresAt: Date;
}> {
    const validatedInput = loginSchema.parse(input);

    const user = await findUserCredentialsByEmail(
        validatedInput.email
    );

    if (!user) {
        throw new InvalidCredentialsError();
    }

    const passwordMatches = await verifyPassword(
        validatedInput.password,
        user.passwordHash
    );

    if (!passwordMatches) {
        throw new InvalidCredentialsError();
    }

    const session = await createUserSession(user.id);

    // Never expose the stored password hash.
    const {
        passwordHash: _passwordHash,
        ...publicUser
    } = user;

    return {
        user: publicUser,
        token: session.token,
        expiresAt: session.expiresAt
    };
}
