import { z } from "zod";

/**
 * UUID schema for standard IDs used across the system (jobId, sessionId, extractionId)
 */
export const uuidSchema = z.string().uuid();

/**
 * POST /api/extract validation
 * Note: 'document' file is handled by Multer, but we validate other fields here.
 */
export const extractSchema = z.object({
    body: z.object({
        sessionId: z.string().uuid().or(z.literal("")).transform(v => v === "" ? undefined : v).optional(),
        webhookUrl: z.string().url().or(z.literal("")).transform(v => v === "" ? undefined : v).optional(),
    }),
    query: z.object({
        mode: z.enum(["sync", "async"]).optional().default("async"),
    }),
});

/**
 * GET /api/jobs/:jobId validation
 */
export const jobParamsSchema = z.object({
    params: z.object({
        jobId: z.string().uuid(),
    }),
});

/**
 * POST /api/jobs/:jobId/retry validation
 */
export const jobRetrySchema = z.object({
    params: z.object({
        jobId: z.string().uuid(),
    }),
});

/**
 * Session-based endpoints validation (GET session, POST validate, GET report)
 */
export const sessionParamsSchema = z.object({
    params: z.object({
        sessionId: z.string().uuid(),
    }),
});

export type ExtractInput = z.infer<typeof extractSchema>;
export type JobParamsInput = z.infer<typeof jobParamsSchema>;
export type JobRetryInput = z.infer<typeof jobRetrySchema>;
export type SessionParamsInput = z.infer<typeof sessionParamsSchema>;
