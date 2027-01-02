import type { Request, Response } from "express";
import { z } from "zod";
import {
    requestExportJob, listExportJobs, getExportJob, getExportArtifact
} from "../services/export.service.js";

const jobIdSchema = z.uuid();

export async function requestExportController(_req: Request, res: Response) {
    const job = await requestExportJob(res.locals.userId as string);
    return res.status(202).json({ job });
}

export async function listExportsController(_req: Request, res: Response) {
    const jobs = await listExportJobs(res.locals.userId as string);
    return res.status(200).json({ jobs });
}

export async function getExportController(req: Request, res: Response) {
    const id = jobIdSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ message: "Invalid export ID." });
    const job = await getExportJob(res.locals.userId as string, id.data);
    if (!job) return res.status(404).json({ message: "Export not found." });
    return res.status(200).json({ job });
}

export async function downloadExportController(req: Request, res: Response) {
    const id = jobIdSchema.safeParse(req.params.id);
    if (!id.success) return res.status(400).json({ message: "Invalid export ID." });
    const job = await getExportArtifact(res.locals.userId as string, id.data);
    if (!job) return res.status(404).json({ message: "Export not found." });
    if (job.status !== "completed" || !job.artifact) {
        return res.status(409).json({ message: "Export is not ready." });
    }
    return res.type("application/json").attachment("chronis-export-" + id.data + ".json")
        .set("Cache-Control", "no-store").status(200).send(JSON.stringify(job.artifact));
}
