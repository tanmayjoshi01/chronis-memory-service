import { lockMemoryOwner } from "./memory.repository.js";
import { regenerateLockedMemories } from "../services/memory.service.js";

import {
    and,
    eq
} from "drizzle-orm";

import { db } from "../config/database.js";
import { devices, events } from "../db/schema.js";

import {
    DeviceCaptureDisabledError,
    DeviceNotFoundError,
    EventConflictError
} from "../errors/ingestion.errors.js";

import type { IngestEventInput } from "../validators/event.validator.js";

export type IngestionResult = {
    accepted: number;
    duplicates: number;
    total: number;
};

/**
 * Locks the device and ingests its complete batch atomically.
 *
 * The device row lock serializes switch changes and ingestion
 * for this device.
 */
export async function ingestDeviceEvents(
    deviceId: string,
    inputEvents: IngestEventInput[],
    secretHash?: string
): Promise<IngestionResult> {
    return db.transaction(async (tx) => {

        // Acquire the user lock before the device lock for memory formation.
        const [owner] = await tx.select({ userId: devices.userId })
            .from(devices).where(eq(devices.id, deviceId));
        if (!owner) throw new DeviceNotFoundError();
        await lockMemoryOwner(tx, owner.userId);

        const [device] = await tx
            .select({
                id: devices.id,
                switchState: devices.switchState,
                secretHash: devices.secretHash
            })
            .from(devices)
            .where(eq(devices.id, deviceId))
            .for("update");

        if (!device) {
            throw new DeviceNotFoundError();
        }
        if (secretHash && device.secretHash !== secretHash) {
            throw new DeviceNotFoundError();
        }

        if (!device.switchState) {
            throw new DeviceCaptureDisabledError();
        }

        let accepted = 0;
        let duplicates = 0;

        for (const event of inputEvents) {
            const capturedAt = new Date(event.capturedAt);

            const [existing] = await tx
                .select({
                    eventIdentifier: events.eventIdentifier,
                    sequenceNumber: events.sequenceNumber,
                    capturedAt: events.capturedAt,
                    payload: events.payload
                })
                .from(events)
                .where(
                    and(
                        eq(events.deviceId, deviceId),
                        eq(
                            events.eventIdentifier,
                            event.eventIdentifier
                        )
                    )
                )
                .limit(1);

            if (existing) {
                const identical =
                    existing.sequenceNumber === event.sequenceNumber &&
                    existing.capturedAt.getTime() === capturedAt.getTime() &&
                    existing.payload === event.payload;

                if (!identical) {
                    throw new EventConflictError(
                        "An existing event identifier was reused with different content."
                    );
                }

                duplicates++;
                continue;
            }

            const [sequenceOwner] = await tx
                .select({
                    eventIdentifier: events.eventIdentifier
                })
                .from(events)
                .where(
                    and(
                        eq(events.deviceId, deviceId),
                        eq(
                            events.sequenceNumber,
                            event.sequenceNumber
                        )
                    )
                )
                .limit(1);

            if (sequenceOwner) {
                throw new EventConflictError(
                    "Sequence number is already assigned to another event."
                );
            }

            await tx
                .insert(events)
                .values({
                    deviceId,
                    eventIdentifier: event.eventIdentifier,
                    sequenceNumber: event.sequenceNumber,
                    capturedAt,
                    payload: event.payload
                });

            accepted++;
        }

        if (accepted > 0) {
            await regenerateLockedMemories(tx, owner.userId);
        }

        return {
            accepted,
            duplicates,
            total: inputEvents.length
        };
    });
}

/**
 * Retrieves events in capture-time order.
 */
export async function listDeviceEvents(
    deviceId: string
) {
    return db
        .select({
            id: events.id,
            eventIdentifier: events.eventIdentifier,
            sequenceNumber: events.sequenceNumber,
            capturedAt: events.capturedAt,
            payload: events.payload,
            receivedAt: events.receivedAt
        })
        .from(events)
        .where(eq(events.deviceId, deviceId))
        .orderBy(
            events.capturedAt,
            events.sequenceNumber,
            events.eventIdentifier
        );
}
