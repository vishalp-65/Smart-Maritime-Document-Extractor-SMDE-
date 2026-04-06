import https from "https";
import { logger } from "../../../config/logger";

// Optimized Agent: Standard keep-alive without aggressive pooling
// Reduced concurrent sockets to save system resources as low latency isn't a priority.
export const highPerformanceAgent = new https.Agent({
    keepAlive: true,
    keepAliveMsecs: 60_000,
    maxSockets: 10,        // Sufficient for standard background processing
    maxFreeSockets: 2,    // Minimize idle connections
    timeout: 60_000,
    scheduling: "fifo",    // standard scheduling
});

/**
 * ConnectionPreflight — Simplified Version
 * 
 * Performance vs Resource Usage Balance:
 * - Removed DNS pre-resolution and TCP handshakes to reduce startup bloat.
 * - Retains Keep-Alive agent for connection efficiency (standard practice).
 * - Minimal startup check to verify API key presence.
 */
export class ConnectionPreflight {
    private static _instance: ConnectionPreflight | null = null;
    private initPromise: Promise<void> | null = null;

    static getInstance(): ConnectionPreflight {
        if (!ConnectionPreflight._instance) {
            ConnectionPreflight._instance = new ConnectionPreflight();
        }
        return ConnectionPreflight._instance;
    }

    /**
     * Application startup check. 
     * Logs environment readiness without performing active network warmups.
     */
    async initialize(): Promise<void> {
        if (!this.initPromise) {
            this.initPromise = (async () => {
                const hasKey = !!process.env.OPENROUTER_API_KEY;
                if (hasKey) {
                    logger.info("[Preflight] LLM Provider configuration verified.");
                } else {
                    logger.warn("[Preflight] Warning: OPENROUTER_API_KEY is not set.");
                }
            })();
        }
        return this.initPromise;
    }

    /** 
     * Simplified no-op methods to maintain compatibility with existing LLM providers
     * without the overhead of tracking 'warm' states.
     */
    async ensureWarmed(provider: string): Promise<void> {
        return Promise.resolve();
    }

    isProviderWarmed(provider: string): boolean {
        return true; 
    }

    getAgent(): https.Agent {
        return highPerformanceAgent;
    }

    cleanup(): void {
        highPerformanceAgent.destroy();
        this.initPromise = null;
        logger.info("[Preflight] LLM connection resources released.");
    }
}

export const connectionPreflight = ConnectionPreflight.getInstance();

// Graceful cleanup
process.once("SIGTERM", () => connectionPreflight.cleanup());
process.once("SIGINT", () => connectionPreflight.cleanup());
