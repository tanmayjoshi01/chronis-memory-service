import {
    lockMemoryOwner, readOwnerEvents, replaceDerivedMemories, type MemoryTransaction
} from "../repositories/memory.repository.js";
import { db } from "../config/database.js";
import { deriveMemories } from "../utils/memory-rules.js";

export async function regenerateLockedMemories(tx: MemoryTransaction, userId: string): Promise<void> {
    const events = await readOwnerEvents(tx, userId);
    await replaceDerivedMemories(tx, userId, deriveMemories(events));
}

export async function regenerateMemories(userId: string): Promise<void> {
    await db.transaction(async tx => {
        await lockMemoryOwner(tx, userId);
        await regenerateLockedMemories(tx, userId);
    });
}
