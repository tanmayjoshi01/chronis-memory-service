
import { z } from "zod";

export const MAX_EVENT_PAYLOAD_BYTES = 16 * 1024;
export const MAX_EVENTS_PER_BATCH = 100;

export const ingestEventsSchema = z.object({
    events: z.array(
        z.object({
            eventIdentifier: z.string().trim().min(1).max(128),

            sequenceNumber: z
                .number()
                .int()
                .positive()
                .max(Number.MAX_SAFE_INTEGER),

            capturedAt: z
                .string()
                .datetime({ offset: true }),

            payload: z.string().min(1).refine(
                value =>
                    Buffer.byteLength(value, "utf8") <=
                    MAX_EVENT_PAYLOAD_BYTES,
                "Event payload must not exceed 16 KB."
            )
        })
    )
        .min(1)
        .max(MAX_EVENTS_PER_BATCH)
});

export type IngestEventInput = z.infer<
    typeof ingestEventsSchema
>["events"][number];
