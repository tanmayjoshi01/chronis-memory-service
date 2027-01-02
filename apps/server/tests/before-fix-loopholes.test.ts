import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });
const database = await import("../src/config/database.js");
const schema = await import("../src/db/schema.js");
const deviceRepository = await import("../src/repositories/device.repository.js");
const eventRepository = await import("../src/repositories/event.repository.js");
const createdUsers: string[] = [];

async function fixture() {
    const [user] = await database.db.insert(schema.users).values({
        email: `before-${randomUUID()}@example.test`,
        passwordHash: "test-only-password-hash"
    }).returning({ id: schema.users.id });
    if (!user) throw new Error("Fixture user missing.");
    createdUsers.push(user.id);
    const [device] = await database.db.insert(schema.devices).values({
        userId: user.id,
        deviceIdentifier: `before-${randomUUID()}`,
        secretHash: "valid-secret-hash",
        switchState: true
    }).returning({ id: schema.devices.id });
    if (!device) throw new Error("Fixture device missing.");
    return device.id;
}

describe("genuine baseline loopholes", () => {
    it("stale ON report must not override newer OFF report", async () => {
        const deviceId = await fixture();
        await (deviceRepository.updateReportedDeviceSwitch as (id: string, state: boolean, timestamp?: string) => Promise<{switchState:boolean}|null>)(
            deviceId, false, "2027-01-02T12:00:00.000Z"
        );
        const stale = await (deviceRepository.updateReportedDeviceSwitch as (id: string, state: boolean, timestamp?: string) => Promise<{switchState:boolean}|null>)(
            deviceId, true, "2027-01-02T11:59:59.000Z"
        );
        expect(stale?.switchState).toBe(false);
    });

    it("ingestion must revalidate credentials inside the transaction", async () => {
        const deviceId = await fixture();
        await expect((eventRepository.ingestDeviceEvents as (
            id: string,
            events: unknown[],
            secretHash?: string
        ) => Promise<unknown>)(
            deviceId,
            [{
                eventIdentifier: `invalid-credential-${randomUUID()}`,
                sequenceNumber: 1,
                capturedAt: "2027-01-02T12:00:00.000Z",
                payload: "This must not be recreated."
            }],
            "wrong-secret-hash"
        )).rejects.toBeDefined();
    });
});

afterEach(async () => {
    for (const userId of createdUsers.splice(0)) {
        await database.db.delete(schema.users).where(eq(schema.users.id, userId));
    }
});
afterAll(async () => {
    await database.closeDatabase();
});
