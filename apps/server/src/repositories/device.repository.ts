
import {
    and,
    eq,
    sql
} from "drizzle-orm";

import { db } from "../config/database.js";
import { devices } from "../db/schema.js";

export type PublicDevice = {
    id: string;
    userId: string;
    deviceIdentifier: string;
    switchState: boolean;
    switchUpdatedAt: Date;
    createdAt: Date;
};

export type CreateDeviceInput = {
    userId: string;
    deviceIdentifier: string;
    secretHash: string;
};

const publicDeviceFields = {
    id: devices.id,
    userId: devices.userId,
    deviceIdentifier: devices.deviceIdentifier,
    switchState: devices.switchState,
    switchUpdatedAt: devices.switchUpdatedAt,
    createdAt: devices.createdAt
};

// Create a device.
export async function createDevice(
    input: CreateDeviceInput
): Promise<PublicDevice> {
    const [device] = await db
        .insert(devices)
        .values({
            userId: input.userId,
            deviceIdentifier: input.deviceIdentifier,
            secretHash: input.secretHash,
            switchState: false
        })
        .returning(publicDeviceFields);

    if (!device) {
        throw new Error("Device creation failed.");
    }

    return device;
}

// List devices belonging to a user.
export async function listUserDevices(
    userId: string
): Promise<PublicDevice[]> {
    return db
        .select(publicDeviceFields)
        .from(devices)
        .where(eq(devices.userId, userId))
        .orderBy(devices.createdAt);
}

// Find a device belonging to a specific user.
export async function findOwnedDevice(
    deviceId: string,
    userId: string
): Promise<PublicDevice | null> {
    const [device] = await db
        .select(publicDeviceFields)
        .from(devices)
        .where(
            and(
                eq(devices.id, deviceId),
                eq(devices.userId, userId)
            )
        )
        .limit(1);

    return device ?? null;
}

// Authenticate a device using its stored secret hash.
export async function findDeviceBySecretHash(
    deviceId: string,
    secretHash: string
): Promise<PublicDevice | null> {
    const [device] = await db
        .select(publicDeviceFields)
        .from(devices)
        .where(
            and(
                eq(devices.id, deviceId),
                eq(devices.secretHash, secretHash)
            )
        )
        .limit(1);

    return device ?? null;
}

// Owner changes the switch state.
export async function updateOwnedDeviceSwitch(
    deviceId: string,
    userId: string,
    switchState: boolean
): Promise<PublicDevice | null> {
    const [device] = await db
        .update(devices)
        .set({
            switchState,
            switchUpdatedAt: sql`now()`
        })
        .where(
            and(
                eq(devices.id, deviceId),
                eq(devices.userId, userId)
            )
        )
        .returning(publicDeviceFields);

    return device ?? null;
}

// Authenticated device reports its switch state.
export async function updateReportedDeviceSwitch(
    deviceId: string,
    switchState: boolean,
    reportTimestamp?: string
): Promise<PublicDevice | null> {
    return db.transaction(async tx => {
        const [current] = await tx.select({
            switchState: devices.switchState,
            switchUpdatedAt: devices.switchUpdatedAt
        }).from(devices).where(eq(devices.id, deviceId)).for("update");
        if (!current) return null;
        const reportTime = reportTimestamp ? new Date(reportTimestamp) : new Date();
        if (Number.isNaN(reportTime.getTime())) return null;
        const currentTime = current.switchUpdatedAt.getTime();
        const reportTimeMs = reportTime.getTime();
        if (reportTimeMs < currentTime) return tx.select(publicDeviceFields).from(devices)
            .where(eq(devices.id, deviceId)).then(rows => rows[0] ?? null);
        if (reportTimeMs === currentTime) {
            if (current.switchState === false || switchState === true) {
                return tx.select(publicDeviceFields).from(devices)
                    .where(eq(devices.id, deviceId)).then(rows => rows[0] ?? null);
            }
        }
        const [device] = await tx.update(devices).set({
            switchState,
            switchUpdatedAt: reportTimestamp ? reportTime : sql`now()`
        }).where(eq(devices.id, deviceId)).returning(publicDeviceFields);
        return device ?? null;
    });
}
