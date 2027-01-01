
import { Router } from "express";

import {
    registerDeviceController,
    listDevicesController,
    getDeviceController,
    changeSwitchController,
    reportSwitchController
} from "../controllers/device.controller.js";

import {
    requireAuthentication
} from "../middleware/auth.middleware.js";

import {
    requireDeviceAuthentication
} from "../middleware/device-auth.middleware.js";

import {
    csrfProtection
} from "../middleware/csrf.middleware.js";

const router = Router();

// User-owned device management.
router.post(
    "/",
    requireAuthentication,
    csrfProtection,
    registerDeviceController
);

router.get(
    "/",
    requireAuthentication,
    listDevicesController
);

router.get(
    "/:id",
    requireAuthentication,
    getDeviceController
);

router.post(
    "/:id/switch",
    requireAuthentication,
    csrfProtection,
    changeSwitchController
);

// Device-authenticated switch report.
router.post(
    "/:id/report-switch",
    requireDeviceAuthentication,
    reportSwitchController
);

export default router;
