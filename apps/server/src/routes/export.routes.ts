import { Router } from "express";

import {
    downloadExportController,
    getExportController,
    listExportsController,
    requestExportController
} from "../controllers/export.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import { csrfProtection } from "../middleware/csrf.middleware.js";

const router = Router();

router.post("/exports", requireAuthentication, csrfProtection, requestExportController);
router.get("/exports", requireAuthentication, listExportsController);
router.get("/exports/:id", requireAuthentication, getExportController);
router.get("/exports/:id/download", requireAuthentication, downloadExportController);

export default router;
