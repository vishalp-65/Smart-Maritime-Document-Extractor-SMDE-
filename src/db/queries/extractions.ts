import { db } from "../client";
import {
    Extraction,
    ExtractionStatus,
    DocumentFields,
    SupportedMimeType,
    ErrorCode,
} from "../../types";

interface ExtractionRow {
    id: string;
    session_id: string;
    job_id: string | null;
    file_hash: string;
    filename: string;
    mime_type: string;
    status: string;
    fields: string | null;
    raw_llm_response: string | null;
    confidence: string | null;
    repaired: number;
    error_code: string | null;
    error_message: string | null;
    processing_time_ms: number | null;
    created_at: string;
    updated_at: string;
}

function rowToExtraction(row: ExtractionRow): Extraction {
    return {
        id: row.id,
        session_id: row.session_id,
        job_id: row.job_id,
        file_hash: row.file_hash,
        filename: row.filename,
        mime_type: row.mime_type as SupportedMimeType,
        status: row.status as ExtractionStatus,
        fields: row.fields ? (JSON.parse(row.fields) as DocumentFields) : null,
        raw_llm_response: row.raw_llm_response,
        confidence: row.confidence as "HIGH" | "LOW" | null,
        repaired: row.repaired === 1,
        error_code: row.error_code as ErrorCode | null,
        error_message: row.error_message,
        processing_time_ms: row.processing_time_ms,
        created_at: new Date(row.created_at),
        updated_at: new Date(row.updated_at),
    };
}

export async function insertExtraction(data: {
    id: string;
    session_id: string;
    job_id: string | null;
    file_hash: string;
    filename: string;
    mime_type: string;
    status: ExtractionStatus;
    fields: DocumentFields | null;
    raw_llm_response: string | null;
    confidence: "HIGH" | "LOW" | null;
    repaired: boolean;
    error_code: string | null;
    error_message: string | null;
    processing_time_ms: number | null;
    created_at: string;
    updated_at: string;
}): Promise<Extraction> {
    await db.query(
        `INSERT INTO extractions
      (id, session_id, job_id, file_hash, filename, mime_type, status, fields,
       raw_llm_response, confidence, repaired, error_code, error_message,
       processing_time_ms, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            data.id,
            data.session_id,
            data.job_id,
            data.file_hash,
            data.filename,
            data.mime_type,
            data.status,
            data.fields !== null ? JSON.stringify(data.fields) : null,
            data.raw_llm_response,
            data.confidence,
            data.repaired ? 1 : 0,
            data.error_code,
            data.error_message,
            data.processing_time_ms,
            data.created_at,
            data.updated_at,
        ],
    );

    const result = await db.query<ExtractionRow>(
        `SELECT * FROM extractions WHERE id = ?`,
        [data.id],
    );
    return rowToExtraction(result.rows[0]);
}

export async function updateExtraction(
    id: string,
    patch: Partial<{
        status: ExtractionStatus;
        fields: DocumentFields | null;
        raw_llm_response: string | null;
        confidence: "HIGH" | "LOW" | null;
        repaired: boolean;
        error_code: string | null;
        error_message: string | null;
        processing_time_ms: number | null;
        updated_at: string;
        job_id: string | null;
    }>,
): Promise<void> {
    const setClauses: string[] = [];
    const params: unknown[] = [];

    if ("status" in patch) {
        setClauses.push("status = ?");
        params.push(patch.status);
    }
    if ("fields" in patch) {
        setClauses.push("fields = ?");
        params.push(
            patch.fields !== null && patch.fields !== undefined
                ? JSON.stringify(patch.fields)
                : null,
        );
    }
    if ("raw_llm_response" in patch) {
        setClauses.push("raw_llm_response = ?");
        params.push(patch.raw_llm_response);
    }
    if ("confidence" in patch) {
        setClauses.push("confidence = ?");
        params.push(patch.confidence);
    }
    if ("repaired" in patch) {
        setClauses.push("repaired = ?");
        params.push(patch.repaired ? 1 : 0);
    }
    if ("error_code" in patch) {
        setClauses.push("error_code = ?");
        params.push(patch.error_code);
    }
    if ("error_message" in patch) {
        setClauses.push("error_message = ?");
        params.push(patch.error_message);
    }
    if ("processing_time_ms" in patch) {
        setClauses.push("processing_time_ms = ?");
        params.push(patch.processing_time_ms);
    }
    if ("updated_at" in patch) {
        setClauses.push("updated_at = ?");
        params.push(patch.updated_at);
    }
    if ("job_id" in patch) {
        setClauses.push("job_id = ?");
        params.push(patch.job_id);
    }

    if (setClauses.length === 0) return;

    params.push(id);
    await db.query(
        `UPDATE extractions SET ${setClauses.join(", ")} WHERE id = ?`,
        params,
    );
}

export async function findExtractionByHash(
    sessionId: string,
    fileHash: string,
): Promise<Extraction | null> {
    const result = await db.query<ExtractionRow>(
        `SELECT * FROM extractions WHERE session_id = ? AND file_hash = ? LIMIT 1`,
        [sessionId, fileHash],
    );
    if (result.rows.length === 0) return null;
    return rowToExtraction(result.rows[0]);
}

export async function findExtractionsBySession(
    sessionId: string,
): Promise<Extraction[]> {
    const result = await db.query<ExtractionRow>(
        `SELECT * FROM extractions WHERE session_id = ? ORDER BY created_at ASC`,
        [sessionId],
    );
    return result.rows.map(rowToExtraction);
}

export async function findExtractionsBySessionAndStatus(
    sessionId: string,
    status: ExtractionStatus,
): Promise<Extraction[]> {
    const result = await db.query<ExtractionRow>(
        `SELECT * FROM extractions WHERE session_id = ? AND status = ?`,
        [sessionId, status],
    );
    return result.rows.map(rowToExtraction);
}

export async function findExtractionById(
    id: string,
): Promise<Extraction | null> {
    const result = await db.query<ExtractionRow>(
        `SELECT * FROM extractions WHERE id = ?`,
        [id],
    );
    if (result.rows.length === 0) return null;
    return rowToExtraction(result.rows[0]);
}
