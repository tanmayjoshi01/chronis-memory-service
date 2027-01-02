import { describe, expect, it } from "vitest";
import {
    resolveEventRelativeText,
    resolveEventRelativeTime
} from "../src/utils/time-resolution.js";

describe("event-relative UTC time resolution", () => {
    it("resolves today, yesterday and tomorrow", () => {
        const date = new Date("2027-01-02T12:00:00.000Z");
        expect(resolveEventRelativeText("I decided today.", date)).toContain("2027-01-02");
        expect(resolveEventRelativeText("I met yesterday.", date)).toContain("2027-01-01");
        expect(resolveEventRelativeText("I will go tomorrow.", date)).toContain("2027-01-03");
    });

    it("uses a strictly preceding Tuesday on same-weekday capture", () => {
        const date = new Date("2027-01-05T12:00:00.000Z");
        expect(resolveEventRelativeText("I met last Tuesday.", date)).toContain("2026-12-29");
    });

    it("handles month and year boundaries", () => {
        expect(resolveEventRelativeText("I met yesterday.", new Date("2027-01-01T00:00:00Z")))
            .toContain("2026-12-31");
        expect(resolveEventRelativeText("I will go next Monday.", new Date("2027-12-31T00:00:00Z")))
            .toContain("2028-01-03");
    });

    it("handles leap-year dates", () => {
        expect(resolveEventRelativeText("I met yesterday.", new Date("2024-03-01T00:00:00Z")))
            .toContain("2024-02-29");
    });

    it("does not depend on server time and preserves unsupported text", () => {
        const date = new Date("2026-06-15T00:00:00Z");
        expect(resolveEventRelativeText("I plan sometime soon.", date)).toBe("I plan sometime soon.");
        expect(resolveEventRelativeTime("I plan tomorrow.", date)).toEqual([
            { source: "tomorrow", resolved: "2026-06-16" }
        ]);
    });
});
