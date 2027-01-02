import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
const database = await import("../src/config/database.js");
const schema = await import("../src/db/schema.js");
const { ingestDeviceEvents } = await import("../src/repositories/event.repository.js");
const { readCurrentMemories } = await import("../src/repositories/memory.repository.js");
const { regenerateMemories } = await import("../src/services/memory.service.js");
const { recallMemory } = await import("../src/services/recall.service.js");

const createdUsers: string[] = [];
async function fixture() {
    const [user] = await database.db.insert(schema.users).values({
        email: "memory-" + randomUUID() + "@example.test",
        passwordHash: "test-only-password-hash"
    }).returning({ id: schema.users.id });
    if (!user) throw new Error("Could not create test user.");
    createdUsers.push(user.id);
    const devices = await database.db.insert(schema.devices).values(
        [1, 2].map(() => ({
            userId: user.id,
            deviceIdentifier: "test-" + randomUUID(),
            secretHash: randomUUID().replace(/-/g, "").padEnd(64, "0"),
            switchState: true
        }))
    ).returning({ id: schema.devices.id });
    const first = devices[0];
    const second = devices[1];
    if (!first || !second) throw new Error("Could not create test devices.");
    return { userId: user.id, first: first.id, second: second.id };
}
function event(identifier: string, sequenceNumber: number, day: number, payload: string) {
    return {
        eventIdentifier: identifier, sequenceNumber, payload,
        capturedAt: new Date(Date.UTC(2026, 0, day)).toISOString()
    };
}

describe("memory persistence", () => {
    it("creates explicit memories and keeps identifiers stable on replay and regeneration", async () => {
        const { userId, first } = await fixture();
        const batch = [event("one", 1, 1, "I decided to study PostgreSQL.")];
        await ingestDeviceEvents(first, batch);
        const before = await readCurrentMemories(userId);
        expect(before).toHaveLength(1);
        await ingestDeviceEvents(first, batch);
        await regenerateMemories(userId);
        const after = await readCurrentMemories(userId);
        expect(after[0]?.id).toBe(before[0]?.id);
        expect(after[0]?.citations).toHaveLength(1);
        const answer = await recallMemory(userId, "What did I decide about PostgreSQL?");
        expect(answer.found).toBe(true);
        expect(answer.citations[0]?.eventIdentifier).toBe("one");
    });
    it("resolves relative time expressions against capturedAt rather than ingestion time", async () => {
        const { userId, first } = await fixture();
        await ingestDeviceEvents(first, [event("temporal", 1, 2, "I decided to meet yesterday.")]);
        const memories = await readCurrentMemories(userId);
        expect(memories).toHaveLength(1);
        expect(memories[0]?.content).toContain("2026-01-01");
        const answer = await recallMemory(userId, "Where did I decide to meet?");
        expect(answer.found).toBe(true);
        expect(answer.citations[0]?.eventIdentifier).toBe("temporal");
    });
    it("forms repeated memories from late arrivals across devices", async () => {
        const { userId, first, second } = await fixture();
        await ingestDeviceEvents(first, [event("a", 1, 20, "Read books.")]);
        await ingestDeviceEvents(second, [event("b", 1, 1, "Read books.")]);
        await ingestDeviceEvents(first, [event("c", 2, 10, "Read books.")]);
        const result = await readCurrentMemories(userId);
        expect(result).toHaveLength(1);
        expect(result[0]?.memoryType).toBe("repeated");
        expect(result[0]?.citations.map(citation => citation.eventIdentifier)).toEqual(["b", "c", "a"]);
    });
    it("serializes concurrent formation across devices", async () => {
        const { userId, first, second } = await fixture();
        await Promise.all([
            ingestDeviceEvents(first, [event("a", 1, 1, "I will read books.")]),
            ingestDeviceEvents(second, [event("b", 1, 2, "I will read books.")])
        ]);
        const result = await readCurrentMemories(userId);
        expect(result).toHaveLength(1);
        expect(result[0]?.citations).toHaveLength(2);
    });
    it("withdraws a repeated memory when a source is deleted", async () => {
        const { userId, first } = await fixture();
        await ingestDeviceEvents(first, [
            event("a", 1, 1, "Read books."),
            event("b", 2, 2, "Read books."),
            event("c", 3, 3, "Read books.")
        ]);
        const before = await readCurrentMemories(userId);
        expect(before).toHaveLength(1);
        const sourceId = before[0]?.citations[0]?.eventId;
        if (!sourceId) throw new Error("Missing test source.");
        await database.db.delete(schema.events).where(eq(schema.events.id, sourceId));
        expect(await readCurrentMemories(userId)).toHaveLength(0);
        await regenerateMemories(userId);
        expect(await readCurrentMemories(userId)).toHaveLength(0);
    });
    it("withdraws an explicit memory when its only source is deleted", async () => {
        const { userId, first } = await fixture();
        await ingestDeviceEvents(first, [event("explicit-source", 1, 1, "I decided to study PostgreSQL.")]);
        const before = await readCurrentMemories(userId);
        expect(before).toHaveLength(1);
        await database.db.delete(schema.events).where(eq(schema.events.id, before[0]!.citations[0]!.eventId));
        expect(await readCurrentMemories(userId)).toHaveLength(0);
        expect((await recallMemory(userId, "PostgreSQL")).found).toBe(false);
    });
});

afterEach(async () => {
    for (const userId of createdUsers.splice(0)) {
        await database.db.delete(schema.users).where(eq(schema.users.id, userId));
    }
});
afterAll(async () => { await database.closeDatabase(); });
