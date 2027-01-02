import { createHash } from "node:crypto";
import { resolveEventRelativeText } from "./time-resolution.js";

export type MemoryType = "explicit" | "repeated";
export type MemoryEvent = {
    id: string;
    capturedAt: Date;
    payload: string;
};
export type DerivedMemory = {
    memoryType: MemoryType;
    content: string;
    normalizedContent: string;
    deterministicKey: string;
    firstObservedAt: Date;
    lastObservedAt: Date;
    sources: { eventId: string; excerpt: string }[];
};

const DAY_MS = 86_400_000;

export function normalizePhrase(value: string): string {
    return value.normalize("NFC").toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}

function sentences(payload: string): string[] {
    return payload.split(/(?<=[.!?])\s+|[\r\n]+/u)
        .map(part => part.trim()).filter(Boolean);
}

function isExplicit(sentence: string): boolean {
    return /^i\s+(?:decided\s+to|will)\s+\S.+/iu.test(sentence);
}

function keyFor(type: MemoryType, normalized: string): string {
    return createHash("sha256").update(type + "\0" + normalized, "utf8").digest("hex");
}

function compareText(a: string, b: string): number {
    return a < b ? -1 : a > b ? 1 : 0;
}

type Occurrence = {
    event: MemoryEvent;
    excerpt: string;
    sourceExcerpt: string;
    day: number;
};

/**
 * UTC calendar days are used. A 30-day window includes its first day
 * and the following 29 days. Sources belong to at least one qualifying
 * window. Ordering uses capture time, then event ID.
 */
export function deriveMemories(input: readonly MemoryEvent[]): DerivedMemory[] {
    const ordered = [...input].sort((a, b) =>
        a.capturedAt.getTime() - b.capturedAt.getTime() || compareText(a.id, b.id));
    const groups = new Map<string, { type: MemoryType; normalized: string; occurrences: Occurrence[] }>();

    for (const event of ordered) {
        const seen = new Set<string>();
        for (const excerpt of sentences(event.payload)) {
            const resolvedExcerpt = resolveEventRelativeText(excerpt, event.capturedAt);
            const normalized = normalizePhrase(resolvedExcerpt);
            if (!normalized) continue;
            const types: MemoryType[] = isExplicit(excerpt) ? ["explicit", "repeated"] : ["repeated"];
            for (const type of types) {
                const key = keyFor(type, normalized);
                if (seen.has(key)) continue;
                seen.add(key);
                let group = groups.get(key);
                if (!group) {
                    group = { type, normalized, occurrences: [] };
                    groups.set(key, group);
                }
                group.occurrences.push({
                    event,
                    excerpt: resolvedExcerpt,
                    sourceExcerpt: excerpt,
                    day: Math.floor(event.capturedAt.getTime() / DAY_MS)
                });
            }
        }
    }

    const result: DerivedMemory[] = [];
    for (const [key, group] of groups) {
        const occurrences = group.occurrences;
        const qualified = new Set<number>();
        if (group.type === "explicit") {
            occurrences.forEach((_, index) => qualified.add(index));
        } else {
            // Each right endpoint advances once. Mark qualifying ranges with
            // a difference array so long histories remain linear per phrase.
            const changes = new Array<number>(occurrences.length + 1).fill(0);
            const dayCounts = new Map<number, number>();
            let right = 0;
            for (let left = 0; left < occurrences.length; left++) {
                const first = occurrences[left]!;
                while (right < occurrences.length && occurrences[right]!.day - first.day < 30) {
                    const day = occurrences[right]!.day;
                    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
                    right++;
                }
                if (dayCounts.size >= 3) {
                    changes[left] = changes[left]! + 1;
                    changes[right] = changes[right]! - 1;
                }
                const remaining = (dayCounts.get(first.day) ?? 1) - 1;
                if (remaining === 0) dayCounts.delete(first.day);
                else dayCounts.set(first.day, remaining);
            }
            let active = 0;
            for (let index = 0; index < occurrences.length; index++) {
                active += changes[index]!;
                if (active > 0) qualified.add(index);
            }
        }
        const selected = occurrences.filter((_, index) => qualified.has(index));
        const first = selected[0];
        const last = selected[selected.length - 1];
        if (!first || !last) continue;
        result.push({
            memoryType: group.type,
            content: first.excerpt,
            normalizedContent: group.normalized,
            deterministicKey: key,
            firstObservedAt: first.event.capturedAt,
            lastObservedAt: last.event.capturedAt,
            sources: selected.map(item => ({ eventId: item.event.id, excerpt: item.sourceExcerpt }))
        });
    }
    return result.sort((a, b) => compareText(a.deterministicKey, b.deterministicKey));
}
