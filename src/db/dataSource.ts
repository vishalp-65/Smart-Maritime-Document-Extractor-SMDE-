import "reflect-metadata";
import { DataSource } from "typeorm";
import { config } from "../config";
import { Session } from "./entities/Session";
import { Extraction } from "./entities/Extraction";
import { Job } from "./entities/Job";
import { Validation } from "./entities/Validation";

// Auto-enable SSL for hosted providers (Supabase, Neon, RDS, etc.)
// DATABASE_SSL=true forces it; hosted hostnames also trigger it automatically.
function shouldUseSsl(): boolean {
    if (config.DATABASE_SSL) return true;
    const url = config.DATABASE_URL.toLowerCase();
    return (
        url.includes("supabase.co") ||
        url.includes("supabase.com") ||
        url.includes("neon.tech") ||
        url.includes("amazonaws.com") ||
        url.includes("azure.com") ||
        url.includes("render.com") ||
        url.includes("elephantsql.com")
    );
}

export const AppDataSource = new DataSource({
    type: "postgres",
    url: config.DATABASE_URL,
    entities: [Session, Extraction, Job, Validation],
    // Disable auto-synchronize to avoid concurrent metadata queries during init.
    // We'll call it manually after initialization.
    synchronize: false,
    logging: config.NODE_ENV === "development" ? ["query", "error"] : ["error"],
    ssl: shouldUseSsl() ? { rejectUnauthorized: false } : false,
    extra: {
        // pg connection pool tuning
        max: 20, // increased for better concurrency
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
    },
});

import { logger } from "../config/logger";

let isInitializing = false;

/**
 * Initialize the TypeORM DataSource with an exponential back-off retry.
 * Safe to call multiple times — only initialises once.
 */
export async function initDatabase(retries = 5, delayMs = 1000): Promise<void> {
    if (AppDataSource.isInitialized || isInitializing) return;
    isInitializing = true;

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            logger.debug(
                `[db] Initializing connection (attempt ${attempt})...`,
            );
            await AppDataSource.initialize();

            // Explicit synchronisation ensures it runs after connection setup
            // is fully established, preventing concurrent initialization queries.
            await AppDataSource.synchronize();

            logger.info(`[db] Connected to PostgreSQL (attempt ${attempt})`);
            isInitializing = false;
            return;
        } catch (err) {
            const isLast = attempt === retries;
            logger.error(
                `[db] Connection attempt ${attempt}/${retries} failed:`,
                err instanceof Error ? err.message : err,
            );
            if (isLast) {
                isInitializing = false;
                throw err;
            }
            await new Promise<void>((r) => setTimeout(r, delayMs * attempt));
        }
    }
    isInitializing = false;
}

/**
 * Health check — returns true if the DB is reachable.
 */
export async function checkDatabaseHealth(): Promise<boolean> {
    try {
        if (!AppDataSource.isInitialized) return false;
        await AppDataSource.query("SELECT 1");
        return true;
    } catch {
        return false;
    }
}

export default AppDataSource;
