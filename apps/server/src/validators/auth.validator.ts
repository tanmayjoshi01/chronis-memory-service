
import { z } from "zod";

export const registerSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address.")
        .max(254, "Email address is too long.")
        .transform((value) => value.toLowerCase()),

    password: z
        .string()
        .min(12, "Password must contain at least 12 characters.")
        .max(128, "Password must not exceed 128 characters."),

    displayName: z
        .string()
        .trim()
        .min(2, "Display name must contain at least 2 characters.")
        .max(100, "Display name must not exceed 100 characters.")
        .optional()
});

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address.")
        .max(254, "Email address is too long.")
        .transform((value) => value.toLowerCase()),

    password: z
        .string()
        .min(1, "Password is required.")
        .max(128, "Invalid credentials.")
});

export type RegisterInput = z.infer<typeof registerSchema>;

export type LoginInput = z.infer<typeof loginSchema>;
