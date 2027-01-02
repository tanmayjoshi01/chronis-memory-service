
import { z } from "zod";

export const registerDeviceSchema = z.object({
    deviceIdentifier: z
        .string()
        .trim()
        .min(3)
        .max(128)
        .regex(
            /^[A-Za-z0-9_-]+$/,
            "Device identifier contains invalid characters."
        )
});

export const switchStateSchema = z.object({
    switchState: z.boolean(),
    reportTimestamp: z.string().datetime({ offset: true }).optional()
});

export type RegisterDeviceInput =
    z.infer<typeof registerDeviceSchema>;

export type SwitchStateInput =
    z.infer<typeof switchStateSchema>;
