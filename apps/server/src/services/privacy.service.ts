import { eraseCapturedData, listPrivacyAudit, verifyPrivacyAuditIntegrity } from "../repositories/privacy.repository.js";

export const ERASE_CONFIRMATION = "ERASE CAPTURED DATA";

export class PrivacyConfirmationError extends Error {
    constructor() {
        super("Explicit confirmation required.");
        this.name = "PrivacyConfirmationError";
    }
}

export async function erasePrivacyData(userId: string, confirmation: string) {
    if (confirmation !== ERASE_CONFIRMATION) throw new PrivacyConfirmationError();
    return eraseCapturedData(userId);
}

export { listPrivacyAudit };
