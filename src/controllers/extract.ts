import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { config } from "../config";
import { upsertSession } from "../db/repositories/sessions";
import {
    insertExtraction,
    markExtractionComplete,
    markExtractionFailed,
    findExtractionById,
} from "../db/repositories/extractions";
import { insertJob } from "../db/repositories/jobs";
import { computeHash, findDuplicate } from "../services/deduplication";
import { LLMService } from "../services/llm";
import { enqueue, getQueueLength } from "../services/queue";
import { toExtractionApiResponse } from "../services/mappers";
import type { SupportedMimeType, ErrorCode, AsyncJobResponse } from "../types";
import { logger } from "../config/logger";

const ALLOWED_MIME_TYPES: SupportedMimeType[] = [
    "image/jpeg",
    "image/png",
    "application/pdf",
];

export async function handleExtract(
    req: Request,
    res: Response,
): Promise<void> {
    const file = req.file;

    // File validation
    if (!file) {
        logger.warn(`[Extract] No file attached. Content-Type: ${req.headers["content-type"]}`);
        res.status(400).json({
            error: "UNSUPPORTED_FORMAT",
            message:
                "No file attached. Send a multipart/form-data request with field 'document'.",
            retryAfterMs: null,
        });
        return;
    }

    const mimeType = file.mimetype as SupportedMimeType;
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        res.status(400).json({
            error: "UNSUPPORTED_FORMAT",
            message: `Unsupported file type: ${file.mimetype}. Allowed: image/jpeg, image/png, application/pdf`,
            retryAfterMs: null,
        });
        return;
    }

    if (file.size > config.MAX_FILE_SIZE_BYTES) {
        res.status(413).json({
            error: "FILE_TOO_LARGE",
            message: `File size ${file.size} bytes exceeds limit of ${config.MAX_FILE_SIZE_BYTES} bytes (10MB)`,
            retryAfterMs: null,
        });
        return;
    }

    // Session resolution
    const sessionId: string =
        (req.body?.sessionId as string | undefined)?.trim() || uuidv4();
    const webhookUrl: string | null =
        (req.body?.webhookUrl as string | undefined)?.trim() || null;
    await upsertSession(sessionId);

    // Deduplication
    const fileHash = computeHash(file.buffer);
    const duplicate = await findDuplicate(sessionId, fileHash);
    if (duplicate) {
        logger.info(
            `[Extract] Duplicate detected for hash ${fileHash.slice(0, 8)}... (Session: ${sessionId})`,
        );
        res.setHeader("X-Deduplicated", "true");
        res.status(200).json(toExtractionApiResponse(duplicate));
        return;
    }

    const mode = ((req.query.mode as string) || "async").toLowerCase();

    // Sync mode
    if (mode === "sync") {
        const extractionId = uuidv4();
        await insertExtraction({
            id: extractionId,
            sessionId,
            jobId: null,
            fileHash,
            filename: file.originalname,
            mimeType,
            status: "PROCESSING",
            fileData: file.buffer,
        });

        const startTime = Date.now();
        const result = await LLMService.extractDocument({
            fileBuffer: file.buffer,
            mimeType,
            filename: file.originalname,
            sessionId,
        });
        const processingTimeMs = Date.now() - startTime;

        if (result.parsed !== null && !result.timedOut) {
            await markExtractionComplete(extractionId, {
                payload: result.parsed,
                rawLlmResponse: result.rawResponse,
                processingTimeMs,
                repaired: result.repaired,
            });
        } else {
            const errorCode: ErrorCode = result.timedOut
                ? "INTERNAL_ERROR"
                : "LLM_JSON_PARSE_FAIL";
            const errorMessage = result.timedOut
                ? "LLM request timed out after 30 seconds"
                : "Document extraction failed after retry. The raw response has been stored for review.";

            await markExtractionFailed(
                extractionId,
                errorCode,
                errorMessage,
                result.rawResponse,
                processingTimeMs,
            );

            res.status(result.timedOut ? 500 : 422).json({
                error: errorCode,
                message: errorMessage,
                extractionId,
                retryAfterMs: null,
            });
            return;
        }

        const extraction = await findExtractionById(extractionId);
        if (!extraction) {
            res.status(500).json({
                error: "INTERNAL_ERROR",
                message:
                    "Failed to retrieve extraction record after processing",
                retryAfterMs: null,
            });
            return;
        }

        res.status(200).json(toExtractionApiResponse(extraction));
        logger.info(`[Extract] Sync extraction finished for ${extractionId}`);
        return;
    }

    // Async mode (default)
    const extractionId = uuidv4();
    const jobId = uuidv4();

    await insertExtraction({
        id: extractionId,
        sessionId,
        jobId,
        fileHash,
        filename: file.originalname,
        mimeType,
        status: "QUEUED",
        fileData: file.buffer,
    });

    await insertJob({
        id: jobId,
        extractionId,
        sessionId,
        status: "QUEUED",
        webhookUrl,
    });

    enqueue(jobId, {
        fileBuffer: file.buffer,
        mimeType,
        filename: file.originalname,
        sessionId,
        fileHash,
        extractionId,
        webhookUrl,
    });

    const queueLen = getQueueLength();
    const estimatedWaitMs = Math.max(queueLen * 6000, 2000);

    const body: AsyncJobResponse = {
        jobId,
        sessionId,
        status: "QUEUED",
        pollUrl: `/api/jobs/${jobId}`,
        estimatedWaitMs,
        webhookUrl,
    };

    logger.info(
        `[Extract] Async job created: JobID=${jobId}, ExtractionID=${extractionId}`,
    );
    res.status(202).json(body);
}
