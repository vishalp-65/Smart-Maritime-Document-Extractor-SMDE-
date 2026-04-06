import type { Request, Response, NextFunction } from "express";
import { logger } from "../config/logger";

/**
 * Lightweight request logger middleware.
 * Logs method, path, status, and duration.
 */
export function requestLogger(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const start = Date.now();
    const { method, originalUrl } = req;

    // Listen for the finish event to log the final status and duration
    res.on("finish", () => {
        const duration = Date.now() - start;
        const status = res.statusCode;

        const message = `${method} ${originalUrl} ${status} - ${duration}ms`;

        if (status >= 500) {
            logger.error(message);
        } else if (status >= 400) {
            logger.warn(message);
        } else {
            logger.info(message);
        }
    });

    next();
}
