import { and, count, eq } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../config/database.js";
import { auditEntries, devices, events, exportJobs, memories, memorySources } from "../db/schema.js";
import { lockMemoryOwner } from "./memory.repository.js";
import { recordPrivacyAudit } from "./export.repository.js";

export async function eraseCapturedData(userId: string) {
    return db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const [eventCount] = await tx.select({ value: count() }).from(events)
            .innerJoin(devices, eq(events.deviceId, devices.id)).where(eq(devices.userId, userId));
        const [sourceCount] = await tx.select({ value: count() }).from(memorySources)
            .innerJoin(memories, eq(memorySources.memoryId, memories.id))
            .where(eq(memories.userId, userId));
        const [memoryCount] = await tx.select({ value: count() }).from(memories).where(eq(memories.userId, userId));
        const [deviceCount] = await tx.select({ value: count() }).from(devices).where(eq(devices.userId, userId));
        const [jobCount] = await tx.select({ value: count() }).from(exportJobs).where(eq(exportJobs.userId, userId));
        const counts = {
            events: eventCount?.value ?? 0, sources: sourceCount?.value ?? 0,
            memories: memoryCount?.value ?? 0, devices: deviceCount?.value ?? 0,
            exportJobs: jobCount?.value ?? 0
        };
        await tx.delete(exportJobs).where(eq(exportJobs.userId, userId));
        await tx.delete(memories).where(eq(memories.userId, userId));
        // Device deletion cascades to the owned events.
        await tx.delete(devices).where(eq(devices.userId, userId));
        await recordPrivacyAudit(tx, userId, "erasure_completed", "success", counts);
        return { counts, completedAt: new Date() };
    });
}

export async function listPrivacyAudit(userId: string) {
    return db.select({
        action: auditEntries.action, result: auditEntries.result,
        occurredAt: auditEntries.occurredAt, counts: auditEntries.counts
    }).from(auditEntries).where(eq(auditEntries.userId, userId))
        .orderBy(auditEntries.occurredAt, auditEntries.id);
}

export async function verifyPrivacyAuditIntegrity(userId: string): Promise<boolean> {
    const entries = await db.select({
        action: auditEntries.action,
        result: auditEntries.result,
        counts: auditEntries.counts,
        previousHash: auditEntries.previousHash,
        integrityHash: auditEntries.integrityHash
    }).from(auditEntries).where(eq(auditEntries.userId, userId))
        .orderBy(auditEntries.occurredAt, auditEntries.id);
    let expectedPrevious: string | null = null;
    for (const entry of entries) {
        if (entry.previousHash === null && entry.integrityHash === null) {
            continue;
        }
        if (entry.previousHash !== expectedPrevious) return false;
        const payload: string = JSON.stringify({
            userId,
            action: entry.action,
            result: entry.result,
            counts: entry.counts,
            previousHash: entry.previousHash
        });
        const expectedHash: string = createHash("sha256").update(payload).digest("hex");
        if (entry.integrityHash !== expectedHash) return false;
        expectedPrevious = entry.integrityHash;
    }
    return true;
}
