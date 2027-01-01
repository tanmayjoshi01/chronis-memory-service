
import {
    createHmac,
    randomBytes,
    timingSafeEqual
} from "node:crypto";

import type {
    Request,
    Response,
    NextFunction
} from "express";

export const CSRF_COOKIE = "chronis_csrf";

const isProduction = process.env.NODE_ENV === "production";

function getSecret(): string {
    const secret = process.env.CSRF_SECRET;

    if (!secret || Buffer.from(secret, "utf8").length < 32) {
        throw new Error("CSRF_SECRET must contain at least 32 bytes.");
    }

    return secret;
}

function signToken(nonce: string): string {
    return createHmac("sha256", getSecret())
        .update(nonce)
        .digest("hex");
}

export function createCsrfToken(): string {
    const nonce = randomBytes(32).toString("base64url");

    return `${nonce}.${signToken(nonce)}`;
}

export function verifyCsrfToken(token: string): boolean {
    try {
        const parts = token.split(".");

        if (parts.length !== 2) {
            return false;
        }

        const [nonce, signature] = parts;

        if (
            !nonce ||
            !signature ||
            !/^[A-Za-z0-9_-]{43}$/.test(nonce) ||
            !/^[a-f0-9]{64}$/.test(signature)
        ) {
            return false;
        }

        const expected = signToken(nonce);

        const actualBuffer = Buffer.from(signature, "hex");
        const expectedBuffer = Buffer.from(expected, "hex");

        return (
            actualBuffer.length === expectedBuffer.length &&
            timingSafeEqual(actualBuffer, expectedBuffer)
        );
    } catch {
        return false;
    }
}

export function csrfTokenController(
    _req: Request,
    res: Response
) {
    const token = createCsrfToken();

    res.cookie(CSRF_COOKIE, token, {
        httpOnly: false,
        secure: isProduction,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 1000
    });

    return res.status(200).json({ csrfToken: token });
}

export function csrfProtection(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const allowedOrigin =
        process.env.FRONTEND_ORIGIN ?? "http://localhost:5173";

    const origin = req.get("Origin");

    if (!origin || origin !== allowedOrigin) {
        return res.status(403).json({
            message: "Request origin is not allowed."
        });
    }

    const cookieToken = req.cookies?.[CSRF_COOKIE];

    const headerToken = req.get("X-CSRF-Token");

    if (
        typeof cookieToken !== "string" ||
        typeof headerToken !== "string"
    ) {
        return res.status(403).json({
            message: "CSRF validation failed."
        });
    }

    const cookieBuffer = Buffer.from(cookieToken);
    const headerBuffer = Buffer.from(headerToken);

    if (
        cookieBuffer.length !== headerBuffer.length ||
        !timingSafeEqual(cookieBuffer, headerBuffer) ||
        !verifyCsrfToken(headerToken)
    ) {
        return res.status(403).json({
            message: "CSRF validation failed."
        });
    }

    next();
}
