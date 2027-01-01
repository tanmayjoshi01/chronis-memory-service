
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

import {
    DeviceIdentifierConflictError
} from "../services/device.service.js";

import {
    DeviceNotFoundError,
    DeviceCaptureDisabledError,
    EventConflictError
} from "../errors/ingestion.errors.js";

export function errorMiddleware(
    error: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
) {
    if (res.headersSent) {
        return;
    }

    // Request validation errors.
    if (error instanceof ZodError) {
        return res.status(400).json({
            message: "Validation failed.",
            errors: error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message
            }))
        });
    }

    // Authentication errors.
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

    // Device errors.
    if (error instanceof DeviceIdentifierConflictError) {
        return res.status(409).json({
            message: error.message
        });
    }

    if (error instanceof DeviceNotFoundError) {
        return res.status(404).json({
            message: error.message
        });
    }

    // Privacy switch errors.
    if (error instanceof DeviceCaptureDisabledError) {
        return res.status(403).json({
            message: error.message
        });
    }

    // Event ingestion conflicts.
    if (error instanceof EventConflictError) {
        return res.status(409).json({
            message: error.message
        });
    }

    // Unexpected internal errors.
    console.error("Unhandled application error:", error);

    return res.status(500).json({
        message: "An unexpected server error occurred."
    });
}
