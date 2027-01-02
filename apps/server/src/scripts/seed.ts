import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

config({ path: fileURLToPath(new URL("../../../../.env", import.meta.url)), quiet: true });

const { eq } = await import("drizzle-orm");
const database = await import("../config/database.js");
const schema = await import("../db/schema.js");
const auth = await import("../services/auth.service.js");
const devicesService = await import("../services/device.service.js");
const ingestion = await import("../services/ingestion.service.js");

const db = database.db;
const closeDatabase = database.closeDatabase;
const users = schema.users;
const devices = schema.devices;
const registerUser = auth.registerUser;
const registerDevice = devicesService.registerDevice;
const changeOwnerSwitch = devicesService.changeOwnerSwitch;
const ingestEvents = ingestion.ingestEvents;

const DEMO_PASSWORD = "Chronis-Local-Synthetic-2027!";

async function ensureUser(email: string, displayName: string) {
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (existing) return existing.id;
    const created = await registerUser({ email, password: DEMO_PASSWORD, displayName });
    return created.id;
}

async function main() {
    const firstUserId = await ensureUser("seed-alpha@example.test", "Seed Alpha");
    const secondUserId = await ensureUser("seed-beta@example.test", "Seed Beta");

    const firstDevices = await db.select({ id: devices.id }).from(devices).where(eq(devices.userId, firstUserId));
    let firstDeviceId = firstDevices.find(() => true)?.id;
    let firstSecret: string | undefined;
    if (!firstDeviceId) {
        const registered = await registerDevice(firstUserId, `seed-alpha-${randomUUID().slice(0, 8)}`);
        firstDeviceId = registered.device.id;
        firstSecret = registered.deviceSecret;
    }
    await changeOwnerSwitch(firstDeviceId, firstUserId, true);

    let secondDeviceId = (await db.select({ id: devices.id }).from(devices).where(eq(devices.userId, secondUserId)))[0]?.id;
    let secondSecret: string | undefined;
    if (!secondDeviceId) {
        const registered = await registerDevice(secondUserId, `seed-beta-${randomUUID().slice(0, 8)}`);
        secondDeviceId = registered.device.id;
        secondSecret = registered.deviceSecret;
    }
    await changeOwnerSwitch(secondDeviceId, secondUserId, true);
    if (secondSecret) {
        await ingestEvents(secondDeviceId, { events: [
            { eventIdentifier: "seed-beta-person-place", sequenceNumber: 1, capturedAt: "2027-01-02T12:20:00.000Z", payload: "I met Alex at the library." }
        ] }, undefined);
    }
    await changeOwnerSwitch(secondDeviceId, secondUserId, false);

    if (firstSecret) {
        await ingestEvents(firstDeviceId, { events: [
            { eventIdentifier: "seed-alpha-decision", sequenceNumber: 1, capturedAt: "2027-01-02T12:00:00.000Z", payload: "I decided to study PostgreSQL." },
            { eventIdentifier: "seed-alpha-commitment", sequenceNumber: 2, capturedAt: "2027-01-02T12:05:00.000Z", payload: "I will complete the Chronis assignment." },
            { eventIdentifier: "seed-alpha-repeat-1", sequenceNumber: 3, capturedAt: "2026-12-19T12:00:00.000Z", payload: "I met Alex at the library." },
            { eventIdentifier: "seed-alpha-repeat-2", sequenceNumber: 4, capturedAt: "2026-12-26T12:00:00.000Z", payload: "I met Alex at the library." },
            { eventIdentifier: "seed-alpha-repeat-3", sequenceNumber: 5, capturedAt: "2027-01-02T12:10:00.000Z", payload: "I met Alex at the library." },
            { eventIdentifier: "seed-alpha-late", sequenceNumber: 6, capturedAt: "2026-12-13T12:00:00.000Z", payload: "I plan to meet Alex yesterday." }
        ] }, undefined);
    }

    console.log("Synthetic Chronis seed completed.");
}

main()
    .catch(() => { console.error("Synthetic seed failed."); process.exitCode = 1; })
    .finally(async () => { await closeDatabase(); });
