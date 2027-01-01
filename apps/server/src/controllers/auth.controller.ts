
import type { Request, Response } from "express";

import {
    registerUser,
    loginUser
} from "../services/auth.service.js";

import {
    revokeUserSession
} from "../services/session.service.js";

import {
    findUserById
} from "../repositories/user.repository.js";

import {
    SESSION_COOKIE,
    SESSION_COOKIE_OPTIONS
} from "../config/auth.js";

// POST /auth/register
export async function registerController(
    req: Request,
    res: Response
) {
    const user = await registerUser(req.body);

    return res.status(201).json({
        message: "Account created successfully.",
        user
    });
}

// POST /auth/login
export async function loginController(
    req: Request,
    res: Response
) {
    const result = await loginUser(req.body);

    res.cookie(
        SESSION_COOKIE,
        result.token,
        {
            ...SESSION_COOKIE_OPTIONS,
            expires: result.expiresAt
        }
    );

    return res.status(200).json({
        message: "Login successful.",
        user: result.user,
        expiresAt: result.expiresAt
    });
}

// POST /auth/logout
export async function logoutController(
    req: Request,
    res: Response
) {
    const token = req.cookies?.[SESSION_COOKIE];

    if (typeof token === "string" && token.length > 0) {
        await revokeUserSession(token);
    }

    res.clearCookie(
        SESSION_COOKIE,
        SESSION_COOKIE_OPTIONS
    );

    return res.status(200).json({
        message: "Logout successful."
    });
}

// GET /auth/me
export async function currentUserController(
    _req: Request,
    res: Response
) {
    const userId = res.locals.userId as string;

    const user = await findUserById(userId);

    if (!user) {
        return res.status(401).json({
            message: "Authentication required."
        });
    }

    return res.status(200).json({ user });
}
