import "reflect-metadata";
import express from "express";
import { initDatabase } from "./db/dataSource";
import { startWorker } from "./services/queue";
import { processJob } from "./services/worker";
import { recoverPendingJobs } from "./services/recovery";
import router from "./routes/routes";
import { errorHandler } from "./middleware/errorHandler";
import { requestLogger } from "./middleware/requestLogger";
import { connectionPreflight } from "./services/llm/providers/ConnectionPreflight";
import { logger } from "./config/logger";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import path from "path";

const app = express();

// Swagger Documentation
try {
    const swaggerPath = path.join(process.cwd(), "docs/swagger.yaml");
    const swaggerDocument = YAML.load(swaggerPath);
    app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
    logger.info(`[app] Swagger documentation loaded from ${swaggerPath}`);
} catch (err) {
    logger.error("[app] Failed to load Swagger documentation:", err);
}

// Middleware
app.use(requestLogger);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use(router);

// Global error handler
app.use(errorHandler);

// Bootstrap: initialise DB then start queue worker
export async function bootstrap(): Promise<void> {
    await initDatabase();
    // Recovery: restore pending jobs from crash
    await recoverPendingJobs();
    // Warm up connections for LLM providers
    connectionPreflight.initialize().catch((err: unknown) => {
        logger.warn("[app] Preflight warning:", (err as Error).message);
    });
    startWorker(processJob);
    logger.info("[app] Database connected, jobs recovered and queue worker started");
}

export default app;
