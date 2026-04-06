import https from "https";
import dns from "dns/promises";
import net from "net";
import { logger } from "../../../config/logger";

// HTTPS Agent

export const highPerformanceAgent = new https.Agent({
    keepAlive: true,
    keepAliveMsecs: 60_000, // 1-minute idle heartbeat
    maxSockets: 50, // concurrent connections per host
    maxFreeSockets: 20, // idle connections kept warm
    timeout: 60_000,
    scheduling: "lifo", // most-recently-used sockets first (warmest)
});

// Provider endpoint catalogue

interface Endpoint {
    label: string;
    host: string;
    port: number;
    healthUrl: string;
    envKey: string; // process.env key for the API key
}

const ENDPOINTS: readonly Endpoint[] = Object.freeze([
    {
        label: "openrouter",
        host: "openrouter.ai",
        port: 443,
        healthUrl: "https://openrouter.ai/api/v1/models",
        envKey: "OPENROUTER_API_KEY",
    },
]);

// Preflight manager

type ProviderLabel = "openrouter";

export class ConnectionPreflight {
    private static _instance: ConnectionPreflight | null = null;

    private readonly warmed = new Map<string, boolean>();
    private initPromise: Promise<void> | null = null;
    private readonly WARMUP_TIMEOUT_MS = 4_000;
    private readonly TCP_TIMEOUT_MS = 2_000;

    // Singleton
    static getInstance(): ConnectionPreflight {
        if (!ConnectionPreflight._instance) {
            ConnectionPreflight._instance = new ConnectionPreflight();
        }
        return ConnectionPreflight._instance;
    }

    // Public API

    /**
     * Call once on application startup.
     * Safe to await or fire-and-forget.
     */
    async initialize(): Promise<void> {
        // Idempotent — multiple callers get the same promise
        if (!this.initPromise) {
            this.initPromise = this._init();
        }
        return this.initPromise;
    }

    /** Mark a provider as warmed (no-op if already done). */
    async ensureWarmed(provider: ProviderLabel): Promise<void> {
        if (this.warmed.get(provider)) return;
        this.warmed.set(provider, true);
        logger.debug(`[Preflight] ${provider} marked warm`);
    }

    isProviderWarmed(provider: ProviderLabel): boolean {
        return this.warmed.get(provider) === true;
    }

    getAgent(): https.Agent {
        return highPerformanceAgent;
    }

    cleanup(): void {
        highPerformanceAgent.destroy();
        this.warmed.clear();
        this.initPromise = null;
        logger.info("[Preflight] Resources released");
    }

    // Internal

    private async _init(): Promise<void> {
        const t0 = Date.now();
        logger.info("[Preflight] Initialising OpenRouter connection...");

        // 1. DNS resolution
        await this.resolveDNSAll();

        // 2. TCP handshake warmup
        await this.warmTCPAll();

        // 3. API warmup
        await this.apiWarmupAll();

        logger.info(`[Preflight] ✓ OpenRouter ready in ${Date.now() - t0}ms`);
    }

    // DNS

    private async resolveDNSAll(): Promise<void> {
        const jobs = ENDPOINTS.map(async ({ host }) => {
            try {
                await dns.lookup(host, { family: 4 });
            } catch (err) {
                logger.warn(
                    `[Preflight] DNS failed for ${host}:`,
                    (err as Error).message,
                );
            }
        });
        await Promise.allSettled(jobs);
    }

    // TCP

    private async warmTCPAll(): Promise<void> {
        const jobs = ENDPOINTS.map(({ host, port }) =>
            this.warmTCP(host, port).catch((err) =>
                logger.debug(
                    `[Preflight] TCP ${host}:${port} skipped:`,
                    (err as Error).message,
                ),
            ),
        );
        await Promise.race([
            Promise.allSettled(jobs),
            sleep(this.WARMUP_TIMEOUT_MS),
        ]);
    }

    private warmTCP(host: string, port: number): Promise<void> {
        return new Promise((resolve, reject) => {
            const t0 = Date.now();
            const sock = net.createConnection({ host, port }, () => {
                logger.debug(
                    `[Preflight] TCP ${host}:${port} ✓ ${Date.now() - t0}ms`,
                );
                sock.destroy();
                resolve();
            });
            sock.setTimeout(this.TCP_TIMEOUT_MS);
            sock.once("timeout", () => {
                sock.destroy();
                reject(new Error("TCP timeout"));
            });
            sock.once("error", reject);
        });
    }

    // API warmup

    private async apiWarmupAll(): Promise<void> {
        const jobs = ENDPOINTS.filter((e) => e.healthUrl && e.envKey).map((e) =>
            this.warmEndpoint(e),
        );

        await Promise.race([
            Promise.allSettled(jobs),
            sleep(this.WARMUP_TIMEOUT_MS),
        ]);
    }

    private async warmEndpoint({
        label,
        healthUrl,
        envKey,
    }: Endpoint): Promise<void> {
        const apiKey = process.env[envKey];
        if (!apiKey) {
            logger.debug(`[Preflight] ${label}: no API key, skipping warmup`);
            return;
        }

        const t0 = Date.now();
        try {
            const res = await fetch(healthUrl, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${apiKey}`,
                    "Content-Type": "application/json",
                },
                signal: AbortSignal.timeout(this.WARMUP_TIMEOUT_MS),
                // @ts-expect-error — Node18+ supports agent on fetch
                agent: highPerformanceAgent,
            });

            const elapsed = Date.now() - t0;
            if (res.ok) {
                this.warmed.set(label, true);
            } else {
                logger.warn(
                    `[Preflight] ${label} warmup HTTP ${res.status} (${elapsed}ms)`,
                );
            }
        } catch (err) {
            const elapsed = Date.now() - t0;
            logger.debug(
                `[Preflight] ${label} warmup failed after ${elapsed}ms:`,
                (err as Error).message,
            );
        }
    }
}

// Helpers

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Singleton

export const connectionPreflight = ConnectionPreflight.getInstance();

// Graceful cleanup on process exit
process.once("SIGTERM", () => connectionPreflight.cleanup());
process.once("SIGINT", () => connectionPreflight.cleanup());
