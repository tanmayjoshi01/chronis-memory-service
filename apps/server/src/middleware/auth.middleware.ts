
import type {
    Request,
    Response,
    NextFunction
} from "express";

import {
    validateUserSession
} from "../services/session.service.js";

import {
    SESSION_COOKIE
} from "../config/auth.js";

export async function requireAuthentication(
    _req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const token = res.req.cookies?.[SESSION_COOKIE];

        if (typeof token !== "string" || !token) {
            return res.status(401).json({
                message: "Authentication required."
            });
        }

        const session = await validateUserSession(token);

        if (!session) {
            return res.status(401).json({
                message: "Session is invalid or expired."
            });
        }

        res.locals.userId = session.userId;
        res.locals.sessionId = session.id;

        next();
    } catch (error) {
        next(error);
    }
}
