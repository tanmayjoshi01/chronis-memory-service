
import type {
    Request,
    Response
} from "express";

import {
    ingestEvents,
    getDeviceEvents
} from "../services/ingestion.service.js";

export async function ingestEventsController(
    req: Request,
    res: Response
) {
    const deviceId = res.locals.deviceId as string;
    const secretHash = res.locals.deviceSecretHash as string;

    const result = await ingestEvents(
        deviceId,
        req.body,
        secretHash
    );

    return res.status(200).json({
        message: "Event batch processed.",
        result
    });
}

export async function listEventsController(
    req: Request,
    res: Response
) {
    const deviceId = String(req.params.id);

    const userId = res.locals.userId as string;

    // Ownership is enforced by checking the device first.
    const { getOwnedDevice } = await import(
        "../services/device.service.js"
    );

    const device = await getOwnedDevice(
        deviceId,
        userId
    );

    if (!device) {
        return res.status(404).json({
            message: "Device not found."
        });
    }

    const result = await getDeviceEvents(deviceId);

    return res.status(200).json({
        events: result
    });
}
