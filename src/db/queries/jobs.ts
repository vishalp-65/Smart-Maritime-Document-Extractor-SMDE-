import { db } from "../client";
import { Job, JobStatus, ErrorCode } from "../../types";

interface JobRow {
    id: string;
    extraction_id: string;
    status: string;
    retryable: number;
    queued_at: string;
    started_at: string | null;
    completed_at: string | null;
    error_code: string | null;
    error_message: string | null;
}

function rowToJob(row: JobRow): Job {
    return {
        id: row.id,
        extraction_id: row.extraction_id,
        status: row.status as JobStatus,
        retryable: row.retryable === 1,
        queued_at: new Date(row.queued_at),
        started_at: row.started_at ? new Date(row.started_at) : null,
        completed_at: row.completed_at ? new Date(row.completed_at) : null,
        error_code: row.error_code as ErrorCode | null,
        error_message: row.error_message,
    };
}

export async function insertJob(data: {
    id: string;
    extraction_id: string;
    status: JobStatus;
    retryable: boolean;
    queued_at: string;
    started_at: string | null;
    completed_at: string | null;
    error_code: string | null;
    error_message: string | null;
}): Promise<Job> {
    await db.query(
        `INSERT INTO jobs
      (id, extraction_id, status, retryable, queued_at, started_at, completed_at, error_code, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            data.id,
            data.extraction_id,
            data.status,
            data.retryable ? 1 : 0,
            data.queued_at,
            data.started_at,
            data.completed_at,
            data.error_code,
            data.error_message,
        ],
    );

    const result = await db.query<JobRow>(`SELECT * FROM jobs WHERE id = ?`, [
        data.id,
    ]);
    return rowToJob(result.rows[0]);
}

export async function updateJob(
    id: string,
    patch: Partial<{
        status: JobStatus;
        retryable: boolean;
        started_at: string | null;
        completed_at: string | null;
        error_code: string | null;
        error_message: string | null;
    }>,
): Promise<void> {
    const setClauses: string[] = [];
    const params: unknown[] = [];

    if ("status" in patch) {
        setClauses.push("status = ?");
        params.push(patch.status);
    }
    if ("retryable" in patch) {
        setClauses.push("retryable = ?");
        params.push(patch.retryable ? 1 : 0);
    }
    if ("started_at" in patch) {
        setClauses.push("started_at = ?");
        params.push(patch.started_at);
    }
    if ("completed_at" in patch) {
        setClauses.push("completed_at = ?");
        params.push(patch.completed_at);
    }
    if ("error_code" in patch) {
        setClauses.push("error_code = ?");
        params.push(patch.error_code);
    }
    if ("error_message" in patch) {
        setClauses.push("error_message = ?");
        params.push(patch.error_message);
    }

    if (setClauses.length === 0) return;

    params.push(id);
    await db.query(
        `UPDATE jobs SET ${setClauses.join(", ")} WHERE id = ?`,
        params,
    );
}

export async function findJobById(id: string): Promise<Job | null> {
    const result = await db.query<JobRow>(`SELECT * FROM jobs WHERE id = ?`, [
        id,
    ]);
    if (result.rows.length === 0) return null;
    return rowToJob(result.rows[0]);
}
