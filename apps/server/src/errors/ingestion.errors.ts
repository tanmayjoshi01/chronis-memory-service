
export class DeviceNotFoundError extends Error {
    constructor() {
        super("Device not found.");
        this.name = "DeviceNotFoundError";
    }
}

export class DeviceCaptureDisabledError extends Error {
    constructor() {
        super("Capture rejected: device privacy switch is OFF.");
        this.name = "DeviceCaptureDisabledError";
    }
}

export class EventConflictError extends Error {
    constructor(message = "Event identifier or sequence conflicts with an existing event.") {
        super(message);
        this.name = "EventConflictError";
    }
}
