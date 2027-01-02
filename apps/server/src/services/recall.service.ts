import { readCurrentMemories } from "../repositories/memory.repository.js";
import { normalizePhrase } from "../utils/memory-rules.js";

const STOP_WORDS = new Set([
    "a", "an", "and", "are", "about", "did", "do", "does", "for", "from",
    "had", "have", "i", "in", "is", "it", "me", "my", "of", "on", "the",
    "to", "was", "were", "what", "when", "where", "which", "who", "why",
    "will", "you", "your", "decide", "decided", "decision", "decisions",
    "tell", "remember", "recorded", "said", "say"
]);

export function recallKeywords(value: string): Set<string> {
    return new Set(normalizePhrase(value).split(" ").filter(
        word => word.length > 1 && !STOP_WORDS.has(word)
    ));
}

type RecallMemory = Awaited<ReturnType<typeof readCurrentMemories>>[number];

export function selectRecall(question: string, memories: readonly RecallMemory[]) {
    const query = recallKeywords(question);
    const noAnswer = {
        answer: "I do not have enough recorded information to answer that question.",
        found: false,
        citations: []
    };
    if (!query.size) return noAnswer;

    const ranked = memories.flatMap(memory => {
        if (!memory.citations.length) return [];
        const words = recallKeywords(memory.content);
        const matches = [...query].filter(word => words.has(word)).length;
        if (!matches || matches / query.size < 0.5) return [];
        return [{ memory, matches }];
    }).sort((a, b) =>
        b.matches - a.matches ||
        Number(b.memory.memoryType === "explicit") - Number(a.memory.memoryType === "explicit") ||
        b.memory.lastObservedAt.getTime() - a.memory.lastObservedAt.getTime() ||
        (a.memory.id < b.memory.id ? -1 : a.memory.id > b.memory.id ? 1 : 0)
    );
    const best = ranked[0]?.memory;
    if (!best) return noAnswer;
    return { answer: best.content, found: true, citations: best.citations };
}

export async function recallMemory(userId: string, question: string) {
    return selectRecall(question, await readCurrentMemories(userId));
}
