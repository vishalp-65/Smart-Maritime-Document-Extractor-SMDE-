import rateLimit from "express-rate-limit";
import { config } from "../config";

export const rateLimiter = rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    max: config.RATE_LIMIT_MAX,
    standardHeaders: true, // Sets RateLimit-* headers per draft RFC
    legacyHeaders: false,
    handler: (_req, res) => {
        const retryAfterSec = Math.ceil(config.RATE_LIMIT_WINDOW_MS / 1000);
        res.setHeader("Retry-After", String(retryAfterSec));
        res.status(429).json({
            error: "RATE_LIMITED",
            message: `Rate limit exceeded: max ${config.RATE_LIMIT_MAX} requests per ${retryAfterSec}s window. Please try again later.`,
            retryAfterMs: config.RATE_LIMIT_WINDOW_MS,
        });
    },
});
