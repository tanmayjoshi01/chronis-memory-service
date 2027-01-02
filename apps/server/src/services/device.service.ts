
import {
    createHash,
    randomBytes
} from "node:crypto";

import {
    createDevice,
    listUserDevices,
    findOwnedDevice,
    findDeviceBySecretHash,
    updateOwnedDeviceSwitch,
    updateReportedDeviceSwitch
} from "../repositories/device.repository.js";

import type {
    PublicDevice
} from "../repositories/device.repository.js";

export class DeviceIdentifierConflictError extends Error {
    constructor() {
        super("This device identifier is already registered.");
        this.name = "DeviceIdentifierConflictError";
    }
}

function hashDeviceSecret(secret: string): string {
    return createHash("sha256")
        .update(secret, "utf8")
        .digest("hex");
}

// Register a device. Return its secret only once.
export async function registerDevice(
    userId: string,
    deviceIdentifier: string
): Promise<{
    device: PublicDevice;
    deviceSecret: string;
}> {
    const deviceSecret = randomBytes(32).toString("base64url");

    const secretHash = hashDeviceSecret(deviceSecret);

    try {
        const device = await createDevice({
            userId,
            deviceIdentifier,
            secretHash
        });

        return {
            device,
            deviceSecret
        };
    } catch (error) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "23505"
        ) {
            throw new DeviceIdentifierConflictError();
        }

        throw error;
    }
}

export async function getUserDevices(
    userId: string
): Promise<PublicDevice[]> {
    return listUserDevices(userId);
}

export async function getOwnedDevice(
    deviceId: string,
    userId: string
): Promise<PublicDevice | null> {
    return findOwnedDevice(deviceId, userId);
}

export async function changeOwnerSwitch(
    deviceId: string,
    userId: string,
    switchState: boolean
): Promise<PublicDevice | null> {
    return updateOwnedDeviceSwitch(
        deviceId,
        userId,
        switchState
    );
}

export async function authenticateDevice(
    deviceId: string,
    secret: string
): Promise<PublicDevice | null> {
    if (
        typeof secret !== "string" ||
        secret.length !== 43
    ) {
        return null;
    }

    return findDeviceBySecretHash(
        deviceId,
        hashDeviceSecret(secret)
    );
}

export async function reportDeviceSwitch(
    deviceId: string,
    switchState: boolean,
    reportTimestamp?: string
): Promise<PublicDevice | null> {
    return updateReportedDeviceSwitch(
        deviceId,
        switchState,
        reportTimestamp
    );
}
