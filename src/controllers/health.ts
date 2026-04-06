import { Request, Response } from "express";
import { checkDatabaseHealth } from "../db/dataSource";
import { isWorkerRunning } from "../services/queue";
import { LLMService } from "../services/llm";
import { config } from "../config";
import type { HealthResponse } from "../types";

const START_TIME = Date.now();

export async function getHealth(_req: Request, res: Response): Promise<void> {
    const dbOk = await checkDatabaseHealth();
    const queueOk = isWorkerRunning();
    const llmOk = await LLMService.isAvailable();

    const overallStatus = dbOk && queueOk && llmOk ? "OK" : "DEGRADED";

    const body: HealthResponse = {
        status: overallStatus,
        version: config.APP_VERSION,
        uptime: Math.floor((Date.now() - START_TIME) / 1000),
        dependencies: {
            database: dbOk ? "OK" : "ERROR",
            llmProvider: llmOk ? "OK" : "ERROR",
            queue: queueOk ? "OK" : "ERROR",
        },
        timestamp: new Date().toISOString(),
    };

    res.status(overallStatus === "OK" ? 200 : 503).json(body);
}
