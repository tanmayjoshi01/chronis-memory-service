import { describe, expect, it, vi } from "vitest";

vi.mock("../src/repositories/memory.repository.js", () => ({ readCurrentMemories: vi.fn() }));
import { recallKeywords, selectRecall } from "../src/services/recall.service.js";

function memory(id: string, content: string, memoryType = "explicit") {
    return {
        id, content, memoryType, userId: "user", normalizedContent: content,
        deterministicKey: id, firstObservedAt: new Date(0), lastObservedAt: new Date(0),
        createdAt: new Date(0), updatedAt: new Date(0),
        citations: [{ memoryId: id, eventId: id, eventIdentifier: id, capturedAt: new Date(0), excerpt: content }]
    };
}

describe("deterministic recall", () => {
    it("normalizes keywords and filters common words", () => {
        expect([...recallKeywords("What did I decide about PostgreSQL?")]).toEqual(["postgresql"]);
    });
    it("returns a grounded answer with its citations", () => {
        const result = selectRecall("What did I decide about PostgreSQL?", [memory("a", "I decided to study PostgreSQL.")]);
        expect(result.found).toBe(true);
        expect(result.answer).toBe("I decided to study PostgreSQL.");
        expect(result.citations[0]?.eventId).toBe("a");
    });
    it("returns no answer for an unrelated or empty query", () => {
        const candidates = [memory("a", "I will study PostgreSQL.")];
        expect(selectRecall("What about astronomy?", candidates).found).toBe(false);
        expect(selectRecall("What did I decide?", candidates).citations).toEqual([]);
    });
    it("does not answer without citations", () => {
        expect(selectRecall("PostgreSQL", [{ ...memory("a", "I will study PostgreSQL."), citations: [] }]).found).toBe(false);
    });
    it("uses stable tie-breaking", () => {
        const candidates = [memory("b", "I will study PostgreSQL."), memory("a", "I will study PostgreSQL.")];
        expect(selectRecall("PostgreSQL", candidates).citations[0]?.memoryId).toBe("a");
        expect(selectRecall("PostgreSQL", candidates.reverse()).citations[0]?.memoryId).toBe("a");
    });
    it("requires at least half of the query keywords", () => {
        expect(selectRecall("PostgreSQL astronomy biology", [memory("a", "I will study PostgreSQL.")]).found).toBe(false);
    });
});
