
import { ZodError } from "zod";

import { registerSchema } from "../validators/auth.validator.js";

import {
    createUser,
    findUserByEmail,
    type PublicUser
} from "../repositories/user.repository.js";

import { hashPassword } from "./password.service.js";

export class EmailAlreadyRegisteredError extends Error {
    constructor() {
        super("An account with this email already exists.");
        this.name = "EmailAlreadyRegisteredError";
    }
}

export async function registerUser(
    input: unknown
): Promise<PublicUser> {

    // Step 1: Validate and normalize registration input.
    const validatedInput = registerSchema.parse(input);

    // Step 2: Check whether the email already exists.
    const existingUser = await findUserByEmail(
        validatedInput.email
    );

    if (existingUser) {
        throw new EmailAlreadyRegisteredError();
    }

    // Step 3: Hash the password using Argon2id.
    const passwordHash = await hashPassword(
        validatedInput.password
    );

    // Step 4: Create the user.
    try {
        return await createUser({
            email: validatedInput.email,
            passwordHash,
            displayName: validatedInput.displayName ?? null
        });

    } catch (error) {

        // Handle concurrent registration attempts.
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
