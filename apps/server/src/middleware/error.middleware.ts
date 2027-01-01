
import type {
    Request,
    Response,
    NextFunction
} from "express";

import { ZodError } from "zod";

import {
    EmailAlreadyRegisteredError,
    InvalidCredentialsError
} from "../services/auth.service.js";

export function errorMiddleware(
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
) {
    if (res.headersSent) {
        return;
    }

    if (error instanceof ZodError) {
        return res.status(400).json({
            message: "Validation failed.",
            errors: error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    if (error instanceof EmailAlreadyRegisteredError) {
        return res.status(409).json({
            message: error.message
        });
    }

    if (error instanceof InvalidCredentialsError) {
        return res.status(401).json({
            message: "Invalid email or password."
        });
    }

    // Do not expose internal database or application errors.
    console.error("Unhandled application error:", error);

    return res.status(500).json({
        message: "An unexpected server error occurred."
    });
}
