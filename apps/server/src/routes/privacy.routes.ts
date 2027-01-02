import { Router } from "express";

import {
    erasePrivacyController,
    listPrivacyAuditController
} from "../controllers/privacy.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import { csrfProtection } from "../middleware/csrf.middleware.js";

const router = Router();

router.post(
    "/privacy/erase",
    requireAuthentication,
    csrfProtection,
    erasePrivacyController
);
router.get("/privacy/audit", requireAuthentication, listPrivacyAuditController);

export default router;
