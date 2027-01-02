import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../config/database.js";
import {
    auditEntries, devices, events, exportJobs, memories, memorySources, users,
    type PrivacyAction, type PrivacyResult
} from "../db/schema.js";
import { lockMemoryOwner, type MemoryTransaction } from "./memory.repository.js";

const jobFields = {
    id: exportJobs.id,
    status: exportJobs.status,
    requestedAt: exportJobs.requestedAt,
    completedAt: exportJobs.completedAt,
    snapshotAt: exportJobs.snapshotAt,
    failureCode: exportJobs.failureCode
};

export async function recordPrivacyAudit(
    tx: MemoryTransaction, userId: string, action: PrivacyAction,
    result: PrivacyResult, counts: Record<string, number>
): Promise<void> {
    const latest = await tx.select({
        integrityHash: auditEntries.integrityHash
    }).from(auditEntries).where(eq(auditEntries.userId, userId))
        .orderBy(desc(auditEntries.occurredAt), desc(auditEntries.id)).limit(1);
    const previousHash = latest[0]?.integrityHash ?? null;
    const payload = JSON.stringify({
        userId,
        action,
        result,
        counts,
        previousHash
    });
    const integrityHash = createHash("sha256").update(payload).digest("hex");
    await tx.insert(auditEntries).values({
        userId,
        action,
        result,
        counts,
        previousHash,
        integrityHash
    });
}

export async function requestExportJob(userId: string) {
    return db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const [job] = await tx.insert(exportJobs).values({ userId }).returning(jobFields);
        if (!job) throw new Error("Export job creation failed.");
        await recordPrivacyAudit(tx, userId, "export_requested", "success", { jobs: 1 });
        return job;
    });
}

export async function listExportJobs(userId: string) {
    return db.select(jobFields).from(exportJobs).where(eq(exportJobs.userId, userId))
        .orderBy(asc(exportJobs.requestedAt), asc(exportJobs.id));
}

export async function getExportJob(userId: string, id: string) {
    const [job] = await db.select(jobFields).from(exportJobs)
        .where(and(eq(exportJobs.userId, userId), eq(exportJobs.id, id))).limit(1);
    return job ?? null;
}

export async function getExportArtifact(userId: string, id: string) {
    return db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const [job] = await tx.select({
            status: exportJobs.status, artifact: exportJobs.artifact
        }).from(exportJobs).where(and(eq(exportJobs.userId, userId), eq(exportJobs.id, id))).limit(1);
        return job ?? null;
    });
}

export async function collectExportSnapshot(tx: MemoryTransaction, userId: string) {
    const [account] = await tx.select({
        id: users.id, email: users.email, displayName: users.displayName, createdAt: users.createdAt
    }).from(users).where(eq(users.id, userId));
    if (!account) throw new Error("Export owner unavailable.");

    const ownedDevices = await tx.select({
        id: devices.id, deviceIdentifier: devices.deviceIdentifier,
        switchState: devices.switchState, switchUpdatedAt: devices.switchUpdatedAt,
        createdAt: devices.createdAt
    }).from(devices).where(eq(devices.userId, userId)).orderBy(devices.id);
    const ownedEvents = await tx.select({
        id: events.id, deviceId: events.deviceId, eventIdentifier: events.eventIdentifier,
        sequenceNumber: events.sequenceNumber, capturedAt: events.capturedAt,
        payload: events.payload, receivedAt: events.receivedAt
    }).from(events).innerJoin(devices, eq(events.deviceId, devices.id))
        .where(eq(devices.userId, userId)).orderBy(events.capturedAt, events.id);
    const ownedMemories = await tx.select().from(memories)
        .where(eq(memories.userId, userId)).orderBy(memories.id);
    const sources = await tx.select({
        memoryId: memorySources.memoryId, eventId: memorySources.eventId
    }).from(memorySources).innerJoin(memories, eq(memorySources.memoryId, memories.id))
        .innerJoin(events, eq(memorySources.eventId, events.id))
        .innerJoin(devices, eq(events.deviceId, devices.id))
        .where(and(eq(memories.userId, userId), eq(devices.userId, userId)))
        .orderBy(memorySources.memoryId, memorySources.eventId);
    const audit = await tx.select({
        action: auditEntries.action, result: auditEntries.result,
        occurredAt: auditEntries.occurredAt, counts: auditEntries.counts
    }).from(auditEntries).where(eq(auditEntries.userId, userId))
        .orderBy(auditEntries.occurredAt, auditEntries.id);
    return { account, devices: ownedDevices, events: ownedEvents, memories: ownedMemories, memorySources: sources, audit };
}

export async function findExportCandidate(userId?: string) {
    const [job] = await db.select({ id: exportJobs.id, userId: exportJobs.userId })
        .from(exportJobs).where(and(inArray(exportJobs.status, ["pending", "processing"]), userId ? eq(exportJobs.userId, userId) : undefined))
        .orderBy(exportJobs.requestedAt, exportJobs.id).limit(1);
    return job ?? null;
}

/**
 * The user lock is always acquired before the job lock. The artifact and
 * completion state commit together. A crash rolls back to the previous state.
 */
export async function completeExportJob(jobId: string, userId: string): Promise<boolean> {
    return db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const [job] = await tx.select({ status: exportJobs.status }).from(exportJobs)
            .where(and(eq(exportJobs.id, jobId), eq(exportJobs.userId, userId))).for("update");
        if (!job || (job.status !== "pending" && job.status !== "processing")) return false;
        const { rows: [clock] } = await tx.execute<{ snapshot_at: string }>(sql`select transaction_timestamp() as snapshot_at`);
        if (!clock) throw new Error("Snapshot timestamp unavailable.");
        await tx.update(exportJobs).set({ status: "processing" }).where(eq(exportJobs.id, jobId));
        const artifact = await collectExportSnapshot(tx, userId);
        await tx.update(exportJobs).set({
            status: "completed", snapshotAt: new Date(clock.snapshot_at), completedAt: new Date(),
            artifact, failureCode: null
        }).where(and(eq(exportJobs.id, jobId), eq(exportJobs.userId, userId)));
        await recordPrivacyAudit(tx, userId, "export_completed", "success", {
            devices: artifact.devices.length, events: artifact.events.length,
            memories: artifact.memories.length, sources: artifact.memorySources.length
        });
        return true;
    }, { isolationLevel: "repeatable read" });
}

export async function failExportJob(jobId: string, userId: string): Promise<void> {
    await db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const [job] = await tx.update(exportJobs).set({
            status: "failed", completedAt: new Date(), artifact: null, failureCode: "EXPORT_FAILED"
        }).where(and(
            eq(exportJobs.id, jobId), eq(exportJobs.userId, userId),
            inArray(exportJobs.status, ["pending", "processing"])
        )).returning({ id: exportJobs.id });
        if (job) await recordPrivacyAudit(tx, userId, "export_failed", "failure", {});
    });
}
