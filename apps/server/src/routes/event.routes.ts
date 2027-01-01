
import { Router } from "express";

import {
    ingestEventsController,
    listEventsController
} from "../controllers/event.controller.js";

import {
    requireAuthentication
} from "../middleware/auth.middleware.js";

import {
    requireDeviceAuthentication
} from "../middleware/device-auth.middleware.js";

const router = Router();

// Device submits an event batch.
router.post(
    "/devices/:id/events",
    requireDeviceAuthentication,
    ingestEventsController
);

// Owner retrieves their device events.
router.get(
    "/devices/:id/events",
    requireAuthentication,
    listEventsController
);

export default router;
