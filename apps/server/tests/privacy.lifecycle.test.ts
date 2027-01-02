import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
const database = await import("../src/config/database.js");
const schema = await import("../src/db/schema.js");
const { ingestDeviceEvents } = await import("../src/repositories/event.repository.js");
const exports = await import("../src/repositories/export.repository.js");
const { erasePrivacyData, ERASE_CONFIRMATION, listPrivacyAudit } = await import("../src/services/privacy.service.js");
const { verifyPrivacyAuditIntegrity } = await import("../src/repositories/privacy.repository.js");
const { readCurrentMemories } = await import("../src/repositories/memory.repository.js");
const { processNextExport } = await import("../src/services/export.service.js");

const createdUsers: string[] = [];
async function fixture() {
    const [user] = await database.db.insert(schema.users).values({
        email: "privacy-" + randomUUID() + "@example.test",
        passwordHash: "test-only-password-hash"
    }).returning({ id: schema.users.id });
    if (!user) throw new Error("Test user creation failed.");
    createdUsers.push(user.id);
    const [device] = await database.db.insert(schema.devices).values({
        userId: user.id, deviceIdentifier: "test-" + randomUUID(),
        secretHash: randomUUID().replace(/-/g, "").padEnd(64, "0"), switchState: true
    }).returning({ id: schema.devices.id });
    if (!device) throw new Error("Test device creation failed.");
    await ingestDeviceEvents(device.id, [{
        eventIdentifier: "first", sequenceNumber: 1,
        capturedAt: "2026-01-01T00:00:00.000Z", payload: "I decided to study PostgreSQL."
    }]);
    return { userId: user.id, deviceId: device.id };
}

describe("persistent export and captured-data lifecycle", () => {
    it("persists a pending job and completes a JSON snapshot", async () => {
        const { userId } = await fixture();
        const job = await exports.requestExportJob(userId);
        expect(job.status).toBe("pending");
        expect((await exports.getExportArtifact(userId, job.id))?.artifact).toBeNull();
        expect(await processNextExport(userId)).toBe(true);
        const result = await exports.getExportArtifact(userId, job.id);
        expect(result?.status).toBe("completed");
        expect(result?.artifact?.events).toHaveLength(1);
        expect(result?.artifact?.memories).toHaveLength(1);
        expect(result?.artifact?.memorySources).toHaveLength(1);
        expect((await exports.getExportJob(userId, job.id))?.snapshotAt).toBeInstanceOf(Date);
        expect((await listPrivacyAudit(userId)).map(row => row.action)).toEqual([
            "export_requested", "export_completed"
        ]);
    });
    it("recovers a persisted processing job", async () => {
        const { userId } = await fixture();
        const job = await exports.requestExportJob(userId);
        await database.db.update(schema.exportJobs).set({ status: "processing" }).where(eq(schema.exportJobs.id, job.id));
        expect(await exports.completeExportJob(job.id, userId)).toBe(true);
        expect((await exports.getExportJob(userId, job.id))?.status).toBe("completed");
    });
    it("commits one completion when two processors overlap", async () => {
        const { userId } = await fixture();
        const job = await exports.requestExportJob(userId);
        const results = await Promise.allSettled([
            exports.completeExportJob(job.id, userId), exports.completeExportJob(job.id, userId)
        ]);
        expect(results.filter(result => result.status === "fulfilled" && result.value)).toHaveLength(1);
        expect((await exports.getExportJob(userId, job.id))?.status).toBe("completed");
        expect((await listPrivacyAudit(userId)).filter(row => row.action === "export_completed")).toHaveLength(1);
    });
    it("keeps snapshot source references consistent during ingestion", async () => {
        const { userId, deviceId } = await fixture();
        const job = await exports.requestExportJob(userId);
        await Promise.all([
            exports.completeExportJob(job.id, userId),
            ingestDeviceEvents(deviceId, [{
                eventIdentifier: "second", sequenceNumber: 2,
                capturedAt: "2026-01-02T00:00:00.000Z", payload: "I will read books."
            }])
        ]);
        const artifact = (await exports.getExportArtifact(userId, job.id))?.artifact;
        const eventRows = artifact?.events as { id: string }[];
        const sources = artifact?.memorySources as { eventId: string }[];
        expect(eventRows.length).toBeGreaterThanOrEqual(1);
        expect(sources.every(source => eventRows.some(event => event.id === source.eventId))).toBe(true);
    });
    it("records a safe failure state", async () => {
        const { userId } = await fixture();
        const job = await exports.requestExportJob(userId);
        await exports.failExportJob(job.id, userId);
        const failed = await exports.getExportJob(userId, job.id);
        expect(failed?.status).toBe("failed");
        expect(failed?.failureCode).toBe("EXPORT_FAILED");
        expect((await exports.getExportArtifact(userId, job.id))?.artifact).toBeNull();
    });
    it("detects tampering with audit metadata", async () => {
        const { userId } = await fixture();
        await exports.requestExportJob(userId);
        expect(await verifyPrivacyAuditIntegrity(userId)).toBe(true);
        await database.db.update(schema.auditEntries)
            .set({ counts: { jobs: 999 } })
            .where(eq(schema.auditEntries.userId, userId));
        expect(await verifyPrivacyAuditIntegrity(userId)).toBe(false);
    });
    it("detects action and result tampering", async () => {
        const { userId } = await fixture();
        await exports.requestExportJob(userId);
        await database.db.update(schema.auditEntries)
            .set({ action: "export_failed" })
            .where(eq(schema.auditEntries.userId, userId));
        expect(await verifyPrivacyAuditIntegrity(userId)).toBe(false);
        await database.db.delete(schema.users).where(eq(schema.users.id, userId));
    });
    it("detects removed intermediate audit records", async () => {
        const { userId } = await fixture();
        await exports.requestExportJob(userId);
        await exports.requestExportJob(userId);
        const rows = await database.db.select({ id: schema.auditEntries.id })
            .from(schema.auditEntries).where(eq(schema.auditEntries.userId, userId))
            .orderBy(schema.auditEntries.occurredAt, schema.auditEntries.id);
        if (rows.length >= 2) {
            await database.db.delete(schema.auditEntries).where(eq(schema.auditEntries.id, rows[0]!.id));
        }
        expect(await verifyPrivacyAuditIntegrity(userId)).toBe(false);
    });
    it("erases captured records and artifacts while retaining the account", async () => {
        const { userId } = await fixture();
        const job = await exports.requestExportJob(userId);
        await exports.completeExportJob(job.id, userId);
        const result = await erasePrivacyData(userId, ERASE_CONFIRMATION);
        expect(result.counts).toEqual({ events: 1, sources: 1, memories: 1, devices: 1, exportJobs: 1 });
        expect(await exports.getExportJob(userId, job.id)).toBeNull();
        expect(await readCurrentMemories(userId)).toHaveLength(0);
        const [account] = await database.db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, userId));
        expect(account?.id).toBe(userId);
        const again = await erasePrivacyData(userId, ERASE_CONFIRMATION);
        expect(Object.values(again.counts).every(value => value === 0)).toBe(true);
        expect((await listPrivacyAudit(userId)).filter(row => row.action === "erasure_completed")).toHaveLength(2);
    });
});

afterEach(async () => {
    for (const userId of createdUsers.splice(0)) {
        await database.db.delete(schema.users).where(eq(schema.users.id, userId));
    }
});
afterAll(async () => { await database.closeDatabase(); });
