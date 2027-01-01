
import { Router } from "express";
import { rateLimit } from "express-rate-limit";

import {
    registerController,
    loginController,
    logoutController,
    currentUserController
} from "../controllers/auth.controller.js";

import {
    csrfProtection,
    csrfTokenController
} from "../middleware/csrf.middleware.js";

import {
    requireAuthentication
} from "../middleware/auth.middleware.js";

const router = Router();

const registrationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many registration attempts. Try again later."
    }
});

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many login attempts. Try again later."
    }
});

// Obtain a CSRF token before authentication operations.
router.get("/csrf", csrfTokenController);

// Registration.
router.post(
    "/register",
    registrationLimiter,
    csrfProtection,
    registerController
);

// Login.
router.post(
    "/login",
    loginLimiter,
    csrfProtection,
    loginController
);

// Logout requires CSRF protection.
// It remains callable when the session is already expired.
router.post(
    "/logout",
    csrfProtection,
    logoutController
);

// Current authenticated user.
router.get(
    "/me",
    requireAuthentication,
    currentUserController
);

export default router;
