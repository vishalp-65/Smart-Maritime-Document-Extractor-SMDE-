import { Request, Response, NextFunction } from "express";
import { AnyZodObject, ZodError } from "zod";
import { logger } from "../config/logger";

/**
 * Higher-order middleware to validate incoming requests against a Zod schema.
 * Supports validation for body, params, and query.
 *
 * @param schema The Zod schema to validate against
 */
export const validate = (schema: AnyZodObject) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        try {
            const parsed = await schema.parseAsync({
                body: req.body || {},
                query: req.query || {},
                params: req.params || {},
            });
            // In Express 5, req.query and req.params are often read-only getters.
            // We mutate the objects instead of reassigning the properties.
            if (parsed.body !== undefined) {
                req.body = parsed.body;
            }

            if (parsed.params && req.params) {
                Object.keys(req.params).forEach((k) => delete (req.params as any)[k]);
                Object.assign(req.params, parsed.params);
            }

            if (parsed.query && req.query) {
                Object.keys(req.query).forEach((k) => delete (req.query as any)[k]);
                Object.assign(req.query, parsed.query);
            }
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const message = error.errors
                    .map((e) => `${e.path.join(".")}: ${e.message}`)
                    .join(", ");

                logger.error(`[Validation] Payload validation failed: ${message}`);

                // Return structured error shape as per assignment specification
                res.status(400).json({
                    error: "VALIDATION_ERROR",
                    message: `Invalid request payload: ${message}`,
                    retryAfterMs: null,
                });
                return;
            }

            // Let the global error handler manage non-Zod errors
            next(error);
        }
    };
};
