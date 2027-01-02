import type { Request, Response } from "express";
import { erasePrivacyData, listPrivacyAudit } from "../services/privacy.service.js";
import { verifyPrivacyAuditIntegrity } from "../repositories/privacy.repository.js";
import { eraseSchema } from "../validators/privacy.validator.js";

export async function erasePrivacyController(req: Request, res: Response) {
    const input = eraseSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Explicit confirmation required." });
    const result = await erasePrivacyData(res.locals.userId as string, input.data.confirmation);
    return res.status(200).json(result);
}

export async function listPrivacyAuditController(_req: Request, res: Response) {
    const userId = res.locals.userId as string;
    const entries = await listPrivacyAudit(userId);
    const integrityValid = await verifyPrivacyAuditIntegrity(userId);
    return res.status(200).json({ entries, integrityValid });
}
