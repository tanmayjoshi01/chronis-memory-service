
import {
    describe,
    it,
    expect,
    beforeAll,
    afterAll
} from "vitest";

import { config } from "dotenv";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

const envPath = fileURLToPath(
    new URL("../../../.env", import.meta.url)
);

const envResult = config({ path: envPath });

if (envResult.error || !process.env.DATABASE_URL) {
    throw new Error("Test database environment unavailable.");
}

const database = await import("../src/config/database.js");
const userRepository = await import("../src/repositories/user.repository.js");
const eventRepository = await import("../src/repositories/event.repository.js");
const schema = await import("../src/db/schema.js");

const email = `event-${randomUUID()}@example.test`;

let userId: string;
let deviceId: string;

const baseTime = Date.parse("2026-12-20T10:00:00.000Z");

function makeEvent(
    eventIdentifier: string,
    sequenceNumber: number,
    offsetMinutes: number,
    payload: string
) {
    return {
        eventIdentifier,
        sequenceNumber,
        capturedAt: new Date(
            baseTime + offsetMinutes * 60_000
        ).toISOString(),
        payload
    };
}

describe("Event ingestion integration tests", () => {
    beforeAll(async () => {
        await database.checkDatabase();

        const user = await userRepository.createUser({
            email,
            passwordHash: "test-only-password-hash"
        });

        userId = user.id;

        const [device] = await database.db
            .insert(schema.devices)
            .values({
                userId,
                deviceIdentifier: `TEST-${randomUUID()}`,
                secretHash: randomUUID().replace(/-/g, "").padEnd(64, "0"),
                switchState: true
            })
            .returning({
                id: schema.devices.id
            });

        if (!device) {
            throw new Error("Test device creation failed.");
        }

        deviceId = device.id;
    });

    it("accepts events when the switch is ON", async () => {
        const result = await eventRepository.ingestDeviceEvents(
            deviceId,
            [
                makeEvent("event-001", 1, 0, "I decided to learn TypeScript.")
            ]
        );

        expect(result.accepted).toBe(1);
        expect(result.duplicates).toBe(0);
    });

    it("does not insert an identical event twice", async () => {
        const event = makeEvent(
            "event-002",
            2,
            1,
            "I will exercise tomorrow."
        );

        const first = await eventRepository.ingestDeviceEvents(
            deviceId,
            [event]
        );

        const second = await eventRepository.ingestDeviceEvents(
            deviceId,
            [event]
        );

        expect(first.accepted).toBe(1);
        expect(second.accepted).toBe(0);
        expect(second.duplicates).toBe(1);
    });

    it("rejects the same identifier with a different payload", async () => {
        const event = makeEvent(
            "event-003",
            3,
            2,
            "Original event."
        );

        await eventRepository.ingestDeviceEvents(
            deviceId,
            [event]
        );

        await expect(
            eventRepository.ingestDeviceEvents(
                deviceId,
                [{
                    ...event,
                    payload: "Modified event."
                }]
            )
        ).rejects.toBeInstanceOf(
            (await import("../src/errors/ingestion.errors.js"))
                .EventConflictError
        );
    });

    it("rejects a sequence number assigned to another event", async () => {
        await expect(
            eventRepository.ingestDeviceEvents(
                deviceId,
                [
                    makeEvent(
                        "event-004",
                        3,
                        3,
                        "Another event."
                    )
                ]
            )
        ).rejects.toThrow(
            "Sequence number is already assigned"
        );
    });

    it("orders late-arriving events by capture time", async () => {
        await eventRepository.ingestDeviceEvents(
            deviceId,
            [
                makeEvent(
                    "event-late",
                    5,
                    -120,
                    "Captured earlier."
                )
            ]
        );

        const result = await eventRepository.listDeviceEvents(
            deviceId
        );

        const lateEvent = result.find(
            event => event.eventIdentifier === "event-late"
        );

        expect(lateEvent).toBeDefined();

        const positions = result.map(
            event => event.eventIdentifier
        );

        expect(positions.indexOf("event-late")).toBeLessThan(
            positions.indexOf("event-001")
        );
    });

    it("rejects ingestion when the switch is OFF", async () => {
        await database.db
            .update(schema.devices)
            .set({ switchState: false })
            .where(eq(schema.devices.id, deviceId));

        await expect(
            eventRepository.ingestDeviceEvents(
                deviceId,
                [
                    makeEvent(
                        "event-off",
                        6,
                        5,
                        "This must not be stored."
                    )
                ]
            )
        ).rejects.toThrow(
            "privacy switch is OFF"
        );
    });

    afterAll(async () => {
        try {
            if (userId) {
                await database.db
                    .delete(schema.users)
                    .where(eq(schema.users.id, userId));
            }
        } finally {
            await database.closeDatabase();
        }
    });
});
