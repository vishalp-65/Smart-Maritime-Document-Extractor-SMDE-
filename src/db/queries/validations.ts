import { db } from "../client";
import { Validation, ValidationFields, ErrorCode } from "../../types";

interface ValidationRow {
    id: string;
    session_id: string;
    status: string;
    result: string | null;
    raw_llm_response: string | null;
    error_code: string | null;
    created_at: string;
}

function rowToValidation(row: ValidationRow): Validation {
    return {
        id: row.id,
        session_id: row.session_id,
        status: row.status as "COMPLETE" | "FAILED",
        result: row.result
            ? (JSON.parse(row.result) as ValidationFields)
            : null,
        raw_llm_response: row.raw_llm_response,
        error_code: row.error_code as ErrorCode | null,
        created_at: new Date(row.created_at),
    };
}

export async function insertValidation(data: {
    id: string;
    session_id: string;
    status: "COMPLETE" | "FAILED";
    result: ValidationFields | null;
    raw_llm_response: string | null;
    error_code: string | null;
    created_at: string;
}): Promise<Validation> {
    await db.query(
        `INSERT INTO validations (id, session_id, status, result, raw_llm_response, error_code, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
            data.id,
            data.session_id,
            data.status,
            data.result !== null ? JSON.stringify(data.result) : null,
            data.raw_llm_response,
            data.error_code,
            data.created_at,
        ],
    );

    const result = await db.query<ValidationRow>(
        `SELECT * FROM validations WHERE id = ?`,
        [data.id],
    );
    return rowToValidation(result.rows[0]);
}

export async function findLatestValidation(
    sessionId: string,
): Promise<Validation | null> {
    const result = await db.query<ValidationRow>(
        `SELECT * FROM validations WHERE session_id = ? ORDER BY created_at DESC LIMIT 1`,
        [sessionId],
    );
    if (result.rows.length === 0) return null;
    return rowToValidation(result.rows[0]);
}
