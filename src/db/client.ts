import { config } from "../config";

export interface DbClient {
    query<T = Record<string, unknown>>(
        sql: string,
        params?: unknown[],
    ): Promise<{ rows: T[] }>;
    close(): Promise<void>;
}

function createSqliteClient(dbUrl: string): DbClient {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Database =
        require("better-sqlite3") as typeof import("better-sqlite3");
    const db = new Database(dbUrl);
    // Enable WAL mode for better concurrency
    db.pragma("journal_mode = WAL");

    return {
        async query<T = Record<string, unknown>>(
            sql: string,
            params: unknown[] = [],
        ): Promise<{ rows: T[] }> {
            const trimmed = sql.trim().toUpperCase();
            if (
                trimmed.startsWith("SELECT") ||
                trimmed.startsWith("PRAGMA") ||
                trimmed.startsWith("WITH")
            ) {
                const stmt = db.prepare(sql);
                const rows = stmt.all(...params) as T[];
                return { rows };
            } else {
                const stmt = db.prepare(sql);
                stmt.run(...params);
                return { rows: [] };
            }
        },
        async close(): Promise<void> {
            db.close();
        },
    };
}

function createPgClient(dbUrl: string): DbClient {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Pool } = require("pg") as typeof import("pg");
    const pool = new Pool({ connectionString: dbUrl });

    return {
        async query<T = Record<string, unknown>>(
            sql: string,
            params: unknown[] = [],
        ): Promise<{ rows: T[] }> {
            const result = await pool.query(sql, params);
            return { rows: result.rows as T[] };
        },
        async close(): Promise<void> {
            await pool.end();
        },
    };
}

function createClient(): DbClient {
    const url = config.DATABASE_URL;
    if (url.startsWith("postgresql://") || url.startsWith("postgres://")) {
        return createPgClient(url);
    }
    return createSqliteClient(url);
}

export const db: DbClient = createClient();

export default db;
