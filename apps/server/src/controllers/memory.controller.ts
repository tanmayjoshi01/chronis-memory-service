import type { Request, Response } from "express";
import { memoryIdSchema } from "../validators/memory.validator.js";
import { readCurrentMemories } from "../repositories/memory.repository.js";
import { recallMemory } from "../services/recall.service.js";
import { recallSchema } from "../validators/recall.validator.js";

export async function listMemoriesController(_req: Request, res: Response) {
    const memories = await readCurrentMemories(res.locals.userId as string);
    return res.status(200).json({ memories });
}

export async function getMemoryController(req: Request, res: Response) {
    const id = memoryIdSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ message: "Invalid memory ID." });
    const [memory] = await readCurrentMemories(res.locals.userId as string, id.data);
    if (!memory) return res.status(404).json({ message: "Memory not found." });
    return res.status(200).json({ memory });
}

export async function recallController(req: Request, res: Response) {
    const input = recallSchema.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Invalid recall question." });
    const answer = await recallMemory(res.locals.userId as string, input.data.question);
    return res.status(200).json(answer);
}
