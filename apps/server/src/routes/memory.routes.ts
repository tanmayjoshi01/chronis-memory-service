import { Router } from "express";

import {
    getMemoryController,
    listMemoriesController,
    recallController
} from "../controllers/memory.controller.js";
import { requireAuthentication } from "../middleware/auth.middleware.js";
import { csrfProtection } from "../middleware/csrf.middleware.js";

const router = Router();

router.get("/memories", requireAuthentication, listMemoriesController);
router.get("/memories/:id", requireAuthentication, getMemoryController);
router.post("/recall", requireAuthentication, csrfProtection, recallController);

export default router;
