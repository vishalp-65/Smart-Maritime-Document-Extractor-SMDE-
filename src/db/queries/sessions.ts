import { db } from "../client";
import { Session } from "../../types";

interface SessionRow {
    id: string;
    created_at: string;
    updated_at: string;
}

function rowToSession(row: SessionRow): Session {
    return {
        id: row.id,
        created_at: new Date(row.created_at),
        updated_at: new Date(row.updated_at),
    };
}

export async function upsertSession(id: string): Promise<void> {
    const now = new Date().toISOString();
    await db.query(
        `INSERT INTO sessions (id, created_at, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET updated_at = excluded.updated_at`,
        [id, now, now],
    );
}

export async function findSession(id: string): Promise<Session | null> {
    const result = await db.query<SessionRow>(
        `SELECT id, created_at, updated_at FROM sessions WHERE id = ?`,
        [id],
    );
    if (result.rows.length === 0) return null;
    return rowToSession(result.rows[0]);
}
