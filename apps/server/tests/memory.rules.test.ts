import { describe, expect, it } from "vitest";
import { deriveMemories, normalizePhrase, type MemoryEvent } from "../src/utils/memory-rules.js";

const start = Date.parse("2026-01-01T00:00:00Z");
function event(id: string, day: number, payload: string): MemoryEvent {
    return { id, capturedAt: new Date(start + day * 86_400_000), payload };
}
function repeated(events: MemoryEvent[]) {
    return deriveMemories(events).filter(memory => memory.memoryType === "repeated");
}

describe("deterministic memory formation", () => {
    it("extracts explicit decisions and commitments", () => {
        const result = deriveMemories([
            event("a", 0, "I decided to study PostgreSQL."),
            event("b", 1, "I will visit Pune next week.")
        ]);
        expect(result.filter(memory => memory.memoryType === "explicit")).toHaveLength(2);
        expect(result.find(memory => memory.content.includes("PostgreSQL"))?.sources[0]?.eventId).toBe("a");
    });
    it("does not classify unrelated or negated decisions as explicit", () => {
        const result = deriveMemories([event("a", 0, "I did not decide to leave. The sky is blue.")]);
        expect(result).toHaveLength(0);
    });
    it("normalizes case, whitespace and punctuation", () => {
        expect(normalizePhrase("  Study,   PostgreSQL! ")).toBe("study postgresql");
        expect(repeated([
            event("a", 0, "Study, PostgreSQL!"),
            event("b", 1, "study postgresql."),
            event("c", 2, "STUDY PostgreSQL")
        ])).toHaveLength(1);
    });
    it("requires three distinct UTC days", () => {
        expect(repeated([event("a", 0, "Read books."), event("b", 1, "Read books.")])).toHaveLength(0);
        expect(repeated([event("a", 0, "Read books. Read books."), event("b", 0.5, "Read books.")])).toHaveLength(0);
        expect(repeated([event("a", 0, "Read books."), event("b", 1, "Read books."), event("c", 2, "Read books.")])).toHaveLength(1);
    });
    it("includes day 29 and excludes day 30 from a 30-day window", () => {
        expect(repeated([event("a", 0, "Read books."), event("b", 15, "Read books."), event("c", 29, "Read books.")])).toHaveLength(1);
        expect(repeated([event("a", 0, "Read books."), event("b", 15, "Read books."), event("c", 30, "Read books.")])).toHaveLength(0);
    });
    it("uses UTC calendar days across offsets", () => {
        const events = [
            { id: "a", capturedAt: new Date("2026-01-01T23:30:00-02:00"), payload: "Read books." },
            { id: "b", capturedAt: new Date("2026-01-03T00:00:00Z"), payload: "Read books." },
            { id: "c", capturedAt: new Date("2026-01-04T00:00:00Z"), payload: "Read books." }
        ];
        expect(repeated(events)).toHaveLength(1);
    });
    it("handles late events and retains only qualifying sources", () => {
        const result = repeated([
            event("z", 90, "Read books."), event("c", 20, "Read books."),
            event("a", 0, "Read books."), event("b", 10, "Read books.")
        ])[0];
        expect(result?.sources.map(source => source.eventId)).toEqual(["a", "b", "c"]);
        expect(result?.firstObservedAt.getTime()).toBe(start);
    });
    it("is stable across input order and resolves timestamp ties by ID", () => {
        const input = [event("b", 0, "I will read books."), event("a", 0, "I will read books.")];
        expect(deriveMemories(input)).toEqual(deriveMemories([...input].reverse()));
        expect(deriveMemories(input)[0]?.sources.map(source => source.eventId)).toEqual(["a", "b"]);
    });
    it("includes sources from overlapping qualifying windows", () => {
        const result = repeated([0, 10, 20, 35].map(day => event(String(day), day, "Read books.")))[0];
        expect(result?.sources).toHaveLength(4);
    });
});
