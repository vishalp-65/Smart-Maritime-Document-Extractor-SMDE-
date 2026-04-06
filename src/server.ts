import { config } from "./config";
import app, { bootstrap } from "./app";
import { logger } from "./config/logger";

const server = bootstrap()
    .then(() => {
        const s = app.listen(config.PORT, () => {
            logger.info(`[server] SMDE v${config.APP_VERSION} listening on port ${config.PORT}`);
        });

        // Graceful shutdown
        const shutdown = async () => {
            logger.info("[server] Shutting down...");
            s.close(async () => {
                logger.info("[server] HTTP server closed.");
                try {
                    const { stopWorker } = await import("./services/queue");
                    stopWorker();
                    
                    const { AppDataSource } = await import("./db/dataSource");
                    if (AppDataSource.isInitialized) {
                        await AppDataSource.destroy();
                        logger.info("[db] Database connection closed.");
                    }
                } catch (err) {
                    logger.error("[server] Error during shutdown:", err);
                }
                process.exit(0);
            });
            
            // Force exit after 10s
            setTimeout(() => {
                logger.warn("[server] Forced exit");
                process.exit(1);
            }, 10000);
        };

        process.on("SIGINT", shutdown);
        process.on("SIGTERM", shutdown);
        
        return s;
    })
    .catch((err: unknown) => {
        logger.error("[server] Fatal startup error:", err);
        process.exit(1);
    });
