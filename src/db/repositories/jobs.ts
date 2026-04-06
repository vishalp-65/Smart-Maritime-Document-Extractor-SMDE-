import { AppDataSource } from "../dataSource";
import { Job } from "../entities/Job";
import type { JobStatus, ErrorCode } from "../../types";

const repo = () => AppDataSource.getRepository(Job);

export interface CreateJobInput {
    id: string;
    extractionId: string;
    sessionId: string;
    status: JobStatus;
}

export async function insertJob(data: CreateJobInput): Promise<Job> {
    const entity = repo().create({
        id: data.id,
        extractionId: data.extractionId,
        sessionId: data.sessionId,
        status: data.status,
        retryable: false,
        queuedAt: new Date(),
    });
    return repo().save(entity);
}

export async function markJobProcessing(id: string): Promise<void> {
    await repo().update(id, {
        status: "PROCESSING",
        startedAt: new Date(),
    });
}

export async function markJobComplete(id: string): Promise<void> {
    await repo().update(id, {
        status: "COMPLETE",
        completedAt: new Date(),
    });
}

export async function markJobFailed(
    id: string,
    errorCode: ErrorCode,
    errorMessage: string,
    retryable: boolean,
): Promise<void> {
    await repo().update(id, {
        status: "FAILED",
        completedAt: new Date(),
        retryable,
        errorCode,
        errorMessage,
    });
}

export async function findJobById(id: string): Promise<Job | null> {
    return repo().findOneBy({ id });
}

/** Count jobs currently ahead of the given jobId in the queue. */
export async function countQueuedBefore(jobId: string): Promise<number> {
    const job = await repo().findOneBy({ id: jobId });
    if (!job) return 0;

    return repo()
        .createQueryBuilder("job")
        .where("job.status = :status", { status: "QUEUED" })
        .andWhere("job.queued_at < :queuedAt", { queuedAt: job.queuedAt })
        .getCount();
}
