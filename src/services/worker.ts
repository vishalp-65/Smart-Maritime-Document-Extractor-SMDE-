import { LLMService } from "./llm";
import { markJobProcessing, markJobComplete, markJobFailed } from "../db/repositories/jobs";
import { markExtractionComplete, markExtractionFailed, clearFileData } from "../db/repositories/extractions";
import type { JobPayload, ErrorCode } from "../types";
import { logger } from "../config/logger";

export async function processJob(
    jobId: string,
    payload: JobPayload,
): Promise<void> {
    logger.info(`[Worker] Processing Job ID: ${jobId}, Extraction ID: ${payload.extractionId}`);

    // Step 1: Mark job PROCESSING
    await markJobProcessing(jobId);

    const startTime = Date.now();

    // Step 2: Call LLM
    try {
        const result = await LLMService.extractDocument({
            fileBuffer: payload.fileBuffer,
            mimeType: payload.mimeType,
            filename: payload.filename,
            sessionId: payload.sessionId,
        });

        const processingTimeMs = Date.now() - startTime;

        // Step 3: Persist result — always store raw response
        if (result.parsed !== null && !result.timedOut) {
            await markExtractionComplete(payload.extractionId, {
                payload: result.parsed,
                rawLlmResponse: result.rawResponse,
                processingTimeMs,
                repaired: result.repaired,
            });
            await markJobComplete(jobId);
            logger.info(`[Worker] Job COMPLETE: ${jobId} in ${processingTimeMs}ms`);
        } else {
            const errorCode: ErrorCode = result.timedOut
                ? "INTERNAL_ERROR"
                : "LLM_JSON_PARSE_FAIL";
            const errorMessage = result.timedOut
                ? "LLM request timed out after 30 seconds"
                : "Document extraction failed after retry. The raw response has been stored for review.";

            await markExtractionFailed(
                payload.extractionId,
                errorCode,
                errorMessage,
                result.rawResponse,
                processingTimeMs,
            );
            await markJobFailed(jobId, errorCode, errorMessage, true);
            logger.warn(`[Worker] Job FAILED: ${jobId} code=${errorCode}`);
        }
    } catch (err) {
        const elapsed = Date.now() - startTime;
        logger.error(`[Worker] Fatal worker error for job ${jobId} after ${elapsed}ms:`, err);
        await markJobFailed(jobId, "INTERNAL_ERROR", "Unexpected worker fault", false);
    } finally {
        // Step 4: Cleanup binary data
        try {
            await clearFileData(payload.extractionId);
        } catch (err) {
            logger.error(`[Worker] Failed to clear file data for extraction ${payload.extractionId}:`, err);
        }
    }
}
