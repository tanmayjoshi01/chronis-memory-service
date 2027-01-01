
import {
    ingestDeviceEvents,
    listDeviceEvents
} from "../repositories/event.repository.js";

import {
    ingestEventsSchema
} from "../validators/event.validator.js";

export async function ingestEvents(
    deviceId: string,
    input: unknown
) {
    const validated = ingestEventsSchema.parse(input);

    return ingestDeviceEvents(
        deviceId,
        validated.events
    );
}

export async function getDeviceEvents(
    deviceId: string
) {
    return listDeviceEvents(deviceId);
}
