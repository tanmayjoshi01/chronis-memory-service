
import type {
    Request,
    Response
} from "express";

import {
    registerDevice,
    getUserDevices,
    getOwnedDevice,
    changeOwnerSwitch,
    reportDeviceSwitch
} from "../services/device.service.js";

import {
    registerDeviceSchema,
    switchStateSchema
} from "../validators/device.validator.js";

// POST /devices
export async function registerDeviceController(
    req: Request,
    res: Response
) {
    const input = registerDeviceSchema.parse(req.body);

    const userId = res.locals.userId as string;

    const result = await registerDevice(
        userId,
        input.deviceIdentifier
    );

    return res.status(201).json({
        message: "Device registered successfully.",
        device: result.device,
        deviceSecret: result.deviceSecret,
        warning: "Copy this secret now. It will not be shown again."
    });
}

// GET /devices
export async function listDevicesController(
    _req: Request,
    res: Response
) {
    const userId = res.locals.userId as string;

    const devices = await getUserDevices(userId);

    return res.status(200).json({ devices });
}

// GET /devices/:id
export async function getDeviceController(
    req: Request,
    res: Response
) {
    const userId = res.locals.userId as string;

    const device = await getOwnedDevice(
        String(req.params.id),
        userId
    );

    if (!device) {
        return res.status(404).json({
            message: "Device not found."
        });
    }

    return res.status(200).json({ device });
}

// POST /devices/:id/switch
export async function changeSwitchController(
    req: Request,
    res: Response
) {
    const input = switchStateSchema.parse(req.body);

    const userId = res.locals.userId as string;

    const device = await changeOwnerSwitch(
        String(req.params.id),
        userId,
        input.switchState
    );

    if (!device) {
        return res.status(404).json({
            message: "Device not found."
        });
    }

    return res.status(200).json({
        message: "Device switch updated.",
        device
    });
}

// POST /devices/:id/report-switch
export async function reportSwitchController(
    req: Request,
    res: Response
) {
    const input = switchStateSchema.parse(req.body);

    const deviceId = res.locals.deviceId as string;

    const device = await reportDeviceSwitch(
        deviceId,
        input.switchState,
        input.reportTimestamp
    );

    if (!device) {
        return res.status(404).json({
            message: "Device not found."
        });
    }

    return res.status(200).json({
        message: "Switch state recorded.",
        device
    });
}
