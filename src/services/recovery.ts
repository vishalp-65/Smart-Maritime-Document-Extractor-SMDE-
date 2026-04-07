import { findPendingJobs } from "../db/repositories/jobs";
import { findExtractionWithData } from "../db/repositories/extractions";
import { enqueue } from "./queue";
import { logger } from "../config/logger";

/**
 * Recovers pending jobs from the database and re-enqueues them.
 * This ensures that jobs are not lost after a server restart or crash.
 */
export async function recoverPendingJobs(): Promise<void> {
    try {
        const pendingJobs = await findPendingJobs();
        if (pendingJobs.length === 0) {
            return;
        }

        logger.info(`[Recovery] Found ${pendingJobs.length} pending jobs to recover`);

        for (const job of pendingJobs) {
            const extraction = await findExtractionWithData(job.extractionId);
            if (!extraction || !extraction.fileData) {
                logger.warn(`[Recovery] Skipping job ${job.id}: extraction data missing`);
                continue;
            }

            enqueue(job.id, {
                fileBuffer: extraction.fileData,
                mimeType: extraction.mimeType,
                filename: extraction.filename,
                sessionId: extraction.sessionId,
                fileHash: extraction.fileHash,
                extractionId: extraction.id,
            });
        }

        logger.info(`[Recovery] Successfully re-enqueued ${pendingJobs.length} jobs`);
    } catch (err) {
        logger.error("[Recovery] Fatal recovery error:", err);
    }
}
