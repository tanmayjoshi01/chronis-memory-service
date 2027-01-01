
import type {
    Request,
    Response,
    NextFunction
} from "express";

import {
    authenticateDevice
} from "../services/device.service.js";

export async function requireDeviceAuthentication(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const authorization = req.get("Authorization");

        if (!authorization?.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Device authentication required."
            });
        }

        const secret = authorization.slice(7).trim();

        const deviceId = String(req.params.id ?? "");

        const device = await authenticateDevice(
            deviceId,
            secret
        );

        if (!device) {
            return res.status(401).json({
                message: "Invalid device credentials."
            });
        }

        res.locals.deviceId = device.id;
        res.locals.deviceUserId = device.userId;

        next();
    } catch (error) {
        next(error);
    }
}
