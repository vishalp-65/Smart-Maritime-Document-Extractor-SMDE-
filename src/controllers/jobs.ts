import { Request, Response } from "express";
import { findJobById, countQueuedBefore, markJobQueued } from "../db/repositories/jobs";
import { findExtractionById } from "../db/repositories/extractions";
import { enqueue, getQueueLength } from "../services/queue";
import { toExtractionApiResponse } from "../services/mappers";
import type { JobStatusResponse, AsyncJobResponse } from "../types";

const ESTIMATED_PROCESSING_MS = 6000;

export async function getJob(req: Request, res: Response): Promise<void> {
    const { jobId } = req.params as { jobId: string };

    const job = await findJobById(jobId);
    if (!job) {
        res.status(404).json({
            error: "JOB_NOT_FOUND",
            message: `Job ${jobId} not found`,
            retryAfterMs: null,
        });
        return;
    }

    // COMPLETE
    if (job.status === "COMPLETE") {
        const extraction = await findExtractionById(job.extractionId);
        const body: JobStatusResponse = {
            jobId: job.id,
            status: "COMPLETE",
            extractionId: job.extractionId,
            result: extraction
                ? toExtractionApiResponse(extraction)
                : undefined,
            completedAt: job.completedAt?.toISOString(),
        };
        res.status(200).json(body);
        return;
    }

    // FAILED
    if (job.status === "FAILED") {
        const body: JobStatusResponse = {
            jobId: job.id,
            status: "FAILED",
            error: job.errorCode ?? "INTERNAL_ERROR",
            message: job.errorMessage ?? "Job failed",
            failedAt: job.completedAt?.toISOString(),
            retryable: job.retryable,
        };
        res.status(200).json(body);
        return;
    }

    // QUEUED
    if (job.status === "QUEUED") {
        const position = await countQueuedBefore(job.id);
        const body: JobStatusResponse = {
            jobId: job.id,
            status: "QUEUED",
            queuePosition: position + 1,
            estimatedCompleteMs: (position + 1) * ESTIMATED_PROCESSING_MS,
        };
        res.status(200).json(body);
        return;
    }

    // PROCESSING
    const elapsed = job.startedAt ? Date.now() - job.startedAt.getTime() : 0;
    const remaining = Math.max(ESTIMATED_PROCESSING_MS - elapsed, 0);

    const body: JobStatusResponse = {
        jobId: job.id,
        status: "PROCESSING",
        startedAt: job.startedAt?.toISOString(),
        estimatedCompleteMs: remaining,
    };
    res.status(200).json(body);
}

export async function retryJob(req: Request, res: Response): Promise<void> {
    const { jobId } = req.params as { jobId: string };

    const job = await findJobById(jobId);
    if (!job) {
        res.status(404).json({
            error: "JOB_NOT_FOUND",
            message: `Job ${jobId} not found`,
        });
        return;
    }

    if (job.status !== "FAILED") {
        res.status(400).json({
            error: "JOB_NOT_RETRYABLE",
            message: `Job ${jobId} is in status ${job.status} and cannot be retried. Only FAILED jobs can be retried.`,
        });
        return;
    }

    const extraction = await findExtractionById(job.extractionId);
    if (!extraction || !extraction.fileData) {
        res.status(410).json({
            error: "INTERNAL_ERROR",
            message: "Underlying file data was already purged or not found. Cannot retry.",
        });
        return;
    }

    // Update DB status
    await markJobQueued(jobId);

    // Re-enqueue
    enqueue(jobId, {
        fileBuffer: extraction.fileData,
        mimeType: extraction.mimeType,
        filename: extraction.filename,
        sessionId: extraction.sessionId,
        fileHash: extraction.fileHash,
        extractionId: extraction.id,
        webhookUrl: job.webhookUrl,
    });

    const queueLen = getQueueLength();
    const estimatedWaitMs = Math.max(queueLen * 6000, 2000);

    const body: AsyncJobResponse = {
        jobId: job.id,
        sessionId: job.sessionId,
        status: "QUEUED",
        pollUrl: `/api/jobs/${job.id}`,
        estimatedWaitMs,
        webhookUrl: job.webhookUrl,
    };

    res.status(202).json(body);
}
