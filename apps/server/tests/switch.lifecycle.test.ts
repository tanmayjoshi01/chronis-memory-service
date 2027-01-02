import { afterAll, afterEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";
import { eq } from "drizzle-orm";

config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)), quiet: true });

const database = await import("../src/config/database.js");
const schema = await import("../src/db/schema.js");
const deviceRepository = await import("../src/repositories/device.repository.js");
const exportRepository = await import("../src/repositories/export.repository.js");
const memoryRepository = await import("../src/repositories/memory.repository.js");
const { ingestDeviceEvents } = await import("../src/repositories/event.repository.js");
const { DeviceNotFoundError } = await import("../src/errors/ingestion.errors.js");

const createdUsers: string[] = [];

async function createUserWithDevice(switchState = false) {
    const [user] = await database.db.insert(schema.users).values({
        email: `switch-${randomUUID()}@example.test`,
        passwordHash: "test-only-password-hash"
    }).returning({ id: schema.users.id });
    if (!user) throw new Error("Test user creation failed.");
    createdUsers.push(user.id);
    const secretHash = randomUUID().replace(/-/g, "").padEnd(64, "0");
    const [device] = await database.db.insert(schema.devices).values({
        userId: user.id,
        deviceIdentifier: `switch-${randomUUID()}`,
        secretHash,
        switchState
    }).returning({ id: schema.devices.id });
    if (!device) throw new Error("Test device creation failed.");
    return { userId: user.id, deviceId: device.id, secretHash };
}

describe("timestamped switch lifecycle", () => {
    it("serializes simultaneous identical batches into one stored event", async () => {
        const { deviceId, secretHash } = await createUserWithDevice(true);
        const event = {
            eventIdentifier: `same-${randomUUID()}`,
            sequenceNumber: 7001,
            capturedAt: "2027-01-02T12:40:00.000Z",
            payload: "I decided to study concurrently."
        };
        const results = await Promise.all([
            ingestDeviceEvents(deviceId, [event], secretHash),
            ingestDeviceEvents(deviceId, [event], secretHash)
        ]);
        expect(results.reduce((sum, result) => sum + result.accepted, 0)).toBe(1);
        expect(results.reduce((sum, result) => sum + result.duplicates, 0)).toBe(1);
    });

    it("allows ingestion before erasure, then removes the ingested data", async () => {
        const fixture = await createUserWithDevice(true);
        await ingestDeviceEvents(fixture.deviceId, [{
            eventIdentifier: `race-before-${randomUUID()}`,
            sequenceNumber: 7002,
            capturedAt: "2027-01-02T12:41:00.000Z",
            payload: "I decided before erasure."
        }], fixture.secretHash);
        const erase = await import("../src/services/privacy.service.js");
        const erasure = await erase.erasePrivacyData(fixture.userId, "ERASE CAPTURED DATA");
        expect(erasure.counts.events).toBe(1);
        await expect(ingestDeviceEvents(fixture.deviceId, [{
            eventIdentifier: `stale-${randomUUID()}`,
            sequenceNumber: 7003,
            capturedAt: "2027-01-02T12:42:00.000Z",
            payload: "This stale device must not recreate data."
        }], fixture.secretHash)).rejects.toBeDefined();
    });

    it("rejects waiting ingestion after erasure completes", async () => {
        const fixture = await createUserWithDevice(true);
        const erase = await import("../src/services/privacy.service.js");
        await erase.erasePrivacyData(fixture.userId, "ERASE CAPTURED DATA");
        await expect(ingestDeviceEvents(fixture.deviceId, [{
            eventIdentifier: `after-erasure-${randomUUID()}`,
            sequenceNumber: 7004,
            capturedAt: "2027-01-02T12:43:00.000Z",
            payload: "This must not be recreated."
        }], fixture.secretHash)).rejects.toBeInstanceOf(DeviceNotFoundError);
    });

    it("does not leave an export downloadable when erasure overlaps completion", async () => {
        const fixture = await createUserWithDevice(true);
        const job = await exportRepository.requestExportJob(fixture.userId);
        const erase = await import("../src/services/privacy.service.js");
        await Promise.all([
            exportRepository.completeExportJob(job.id, fixture.userId),
            erase.erasePrivacyData(fixture.userId, "ERASE CAPTURED DATA")
        ]);
        expect(await exportRepository.getExportArtifact(fixture.userId, job.id)).toBeNull();
    });

    it("does not let a stale ON report override a newer OFF report", async () => {
        const { deviceId } = await createUserWithDevice(true);
        const newer = "2027-01-02T12:00:00.000Z";
        await deviceRepository.updateReportedDeviceSwitch(deviceId, false, newer);
        const stale = await deviceRepository.updateReportedDeviceSwitch(
            deviceId,
            true,
            "2027-01-02T11:59:59.000Z"
        );
        expect(stale?.switchState).toBe(false);
    });

    it("prefers OFF for conflicting reports at an identical timestamp", async () => {
        const { deviceId } = await createUserWithDevice(true);
        const timestamp = "2027-01-02T12:30:00.000Z";
        await database.db.update(schema.devices)
            .set({ switchUpdatedAt: new Date(timestamp) })
            .where(eq(schema.devices.id, deviceId));
        const result = await deviceRepository.updateReportedDeviceSwitch(deviceId, false, timestamp);
        expect(result?.switchState).toBe(false);
    });

    it("rejects ingestion when the revalidated credential differs", async () => {
        const { deviceId } = await createUserWithDevice(true);
        await expect(ingestDeviceEvents(deviceId, [{
            eventIdentifier: `credential-${randomUUID()}`,
            sequenceNumber: 1,
            capturedAt: "2027-01-02T12:31:00.000Z",
            payload: "This must not be accepted."
        }], "invalid-revalidated-secret-hash")).rejects.toBeInstanceOf(DeviceNotFoundError);
    });

    it("does not expose cross-user memories or exports", async () => {
        const owner = await createUserWithDevice(true);
        const other = await createUserWithDevice(true);
        await ingestDeviceEvents(owner.deviceId, [{
            eventIdentifier: `owner-${randomUUID()}`,
            sequenceNumber: 1,
            capturedAt: "2027-01-02T12:32:00.000Z",
            payload: "I decided to study PostgreSQL."
        }]);
        const memories = await memoryRepository.readCurrentMemories(owner.userId);
        expect(memories).toHaveLength(1);
        expect(await memoryRepository.readCurrentMemories(other.userId, memories[0]?.id)).toEqual([]);
        const job = await exportRepository.requestExportJob(owner.userId);
        expect(await exportRepository.getExportJob(other.userId, job.id)).toBeNull();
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
