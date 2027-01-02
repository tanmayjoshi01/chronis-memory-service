import { setTimeout as delay } from "node:timers/promises";
import {
    completeExportJob, findExportCandidate, failExportJob,
    requestExportJob, listExportJobs, getExportJob, getExportArtifact
} from "../repositories/export.repository.js";

export { requestExportJob, listExportJobs, getExportJob, getExportArtifact };

function errorCode(error: unknown): string | undefined {
    const seen = new Set<unknown>();
    let current = error;
    while (current && typeof current === "object" && !seen.has(current)) {
        seen.add(current);
        const value = current as { code?: unknown; cause?: unknown };
        if (typeof value.code === "string") return value.code;
        current = value.cause;
    }
    return undefined;
}

export async function processNextExport(userId?: string): Promise<boolean> {
    const candidate = await findExportCandidate(userId);
    if (!candidate) return false;
    try {
        await completeExportJob(candidate.id, candidate.userId);
    } catch (error) {
        const code = errorCode(error);
        // A competing transaction or unavailable database can be retried.
        if (code && (["40001", "40P01", "57P01"].includes(code) ||
            code.startsWith("08") || code.startsWith("ECONN"))) return true;
        await failExportJob(candidate.id, candidate.userId);
    }
    return true;
}

export function startExportWorker(): { stop: () => Promise<void> } {
    const controller = new AbortController();
    const run = async () => {
        while (!controller.signal.aborted) {
            let processed = false;
            try {
                processed = await processNextExport();
            } catch {
                // Keep the persistent queue available for a later poll.
            }
            if (!processed && !controller.signal.aborted) {
                try {
                    await delay(1000, undefined, { signal: controller.signal });
                } catch {
                    if (!controller.signal.aborted) throw new Error("Export worker delay failed.");
                }
            }
        }
    };
    const task = run();
    return { stop: async () => { controller.abort(); await task; } };
}
