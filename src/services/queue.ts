import type { JobPayload } from "../types";
import { logger } from "../config/logger";

export type JobHandler = (jobId: string, payload: JobPayload) => Promise<void>;

interface QueueItem {
    jobId: string;
    payload: JobPayload;
    enqueuedAt: Date;
}

const queue: QueueItem[] = [];
let workerRunning = false;
let isActive = true;

export function enqueue(jobId: string, payload: JobPayload): void {
    logger.info(`[Queue] Job enqueued: ${jobId}`);
    queue.push({ jobId, payload, enqueuedAt: new Date() });
}

/** Position of a job in the queue (0-indexed). -1 if not found. */
export function getQueuePosition(jobId: string): number {
    return queue.findIndex((item) => item.jobId === jobId);
}

/** Current length of the pending queue. */
export function getQueueLength(): number {
    return queue.length;
}

/** Whether the worker loop is active. */
export function isWorkerRunning(): boolean {
    return workerRunning;
}

export function startWorker(handler: JobHandler): void {
    if (workerRunning) return;
    workerRunning = true;
    isActive = true;

    void (async () => {
        while (isActive) {
            if (queue.length === 0) {
                await new Promise<void>((resolve) =>
                    setTimeout(resolve, 100),
                );
                continue;
            }

            const item = queue.shift()!;
            try {
                logger.info(`[Queue] Processing job: ${item.jobId}`);
                await handler(item.jobId, item.payload);
                logger.info(`[Queue] Job finished: ${item.jobId}`);
            } catch (err) {
                logger.error(`[Queue] Unhandled error for job ${item.jobId}:`, err);
            }
        }
        workerRunning = false;
    })();
}

export function stopWorker(): void {
    isActive = false;
    logger.info("[Queue] Worker stop requested");
}
