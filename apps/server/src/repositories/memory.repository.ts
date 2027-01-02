import { and, eq } from "drizzle-orm";
import { db } from "../config/database.js";
import { devices, events, memories, memorySources, users } from "../db/schema.js";
import { deriveMemories, type DerivedMemory } from "../utils/memory-rules.js";

export type MemoryTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockMemoryOwner(tx: MemoryTransaction, userId: string): Promise<void> {
    await tx.select({ id: users.id }).from(users).where(eq(users.id, userId)).for("update");
}

export async function readOwnerEvents(tx: MemoryTransaction, userId: string) {
    return tx.select({
        id: events.id,
        capturedAt: events.capturedAt,
        payload: events.payload
    }).from(events).innerJoin(devices, eq(events.deviceId, devices.id))
        .where(eq(devices.userId, userId))
        .orderBy(events.capturedAt, events.id);
}

export async function replaceDerivedMemories(
    tx: MemoryTransaction, userId: string, derived: DerivedMemory[]
): Promise<void> {
    const existing = await tx.select({
        id: memories.id, key: memories.deterministicKey
    }).from(memories).where(eq(memories.userId, userId));
    const remaining = new Map(existing.map(row => [row.key, row.id]));

    for (const memory of derived) {
        const values = {
            memoryType: memory.memoryType,
            content: memory.content,
            normalizedContent: memory.normalizedContent,
            firstObservedAt: memory.firstObservedAt,
            lastObservedAt: memory.lastObservedAt
        };
        const [row] = await tx.insert(memories).values({
            userId, deterministicKey: memory.deterministicKey, ...values
        }).onConflictDoUpdate({
            target: [memories.userId, memories.deterministicKey],
            set: { ...values, updatedAt: new Date() }
        }).returning({ id: memories.id });
        if (!row) throw new Error("Memory persistence failed.");
        remaining.delete(memory.deterministicKey);
        await tx.delete(memorySources).where(eq(memorySources.memoryId, row.id));
        if (memory.sources.length) {
            await tx.insert(memorySources).values(memory.sources.map(source => ({
                memoryId: row.id, eventId: source.eventId
            })));
        }
    }
    for (const id of remaining.values()) {
        await tx.delete(memories).where(and(eq(memories.id, id), eq(memories.userId, userId)));
    }
}

/** Recheck surviving source events before returning stored memories. */
export async function readCurrentMemories(userId: string, memoryId?: string) {
    return db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        const rows = await tx.select().from(memories).where(memoryId
            ? and(eq(memories.userId, userId), eq(memories.id, memoryId))
            : eq(memories.userId, userId))
            .orderBy(memories.lastObservedAt, memories.id);
        const output = [];
        for (const row of rows) {
            const sources = await tx.select({
                id: events.id,
                eventIdentifier: events.eventIdentifier,
                capturedAt: events.capturedAt,
                payload: events.payload
            }).from(memorySources)
                .innerJoin(events, eq(memorySources.eventId, events.id))
                .innerJoin(devices, eq(events.deviceId, devices.id))
                .where(and(eq(memorySources.memoryId, row.id), eq(devices.userId, userId)))
                .orderBy(events.capturedAt, events.id);
            const current = deriveMemories(sources).find(
                candidate => candidate.deterministicKey === row.deterministicKey
            );
            if (!current) continue;
            const byId = new Map(sources.map(source => [source.id, source]));
            const citations = current.sources.flatMap(source => {
                const event = byId.get(source.eventId);
                return event ? [{
                    memoryId: row.id,
                    eventId: event.id,
                    eventIdentifier: event.eventIdentifier,
                    capturedAt: event.capturedAt,
                    excerpt: source.excerpt
                }] : [];
            });
            if (citations.length) output.push({
                ...row, content: current.content,
                firstObservedAt: current.firstObservedAt,
                lastObservedAt: current.lastObservedAt, citations
            });
        }
        return output;
    });
}
