import { config } from "../config";
import type {
    ExtractionParams,
    LLMExtractionResult,
    LLMValidationResult,
    LLMExtractionPayload,
    LLMValidationPayload,
    ValidationDocInput,
} from "../types";
import { EXTRACTION_PROMPT, buildFocusedPrompt } from "../prompts/extraction";
import { buildValidationPrompt } from "../prompts/validation";
import { openRouterProvider } from "./llm/providers/OpenRouterProvider";
import { logger } from "../config/logger";

// ─── JSON Parsing Utilities ───────────────────────────────────────────────────

/**
 * Strip markdown fences, locate outermost { and }, and JSON.parse.
 * Returns null on any failure.
 */
export function parseJsonFromLLMResponse(raw: string): unknown | null {
    try {
        // Strip one or more markdown fences, with any language tag
        let candidate = raw
            .replace(/^```[\w]*\s*/i, "")
            .replace(/\s*```\s*$/i, "")
            .trim();

        // Locate outermost { }
        const start = candidate.indexOf("{");
        const end = candidate.lastIndexOf("}");
        if (start === -1 || end === -1 || end < start) return null;

        candidate = candidate.slice(start, end + 1);
        return JSON.parse(candidate);
    } catch {
        return null;
    }
}

/**
 * Second LLM call asking for a clean JSON repair.
 * Returns null on any failure; never throws.
 */
async function repairJson(raw: string): Promise<unknown | null> {
    try {
        const response = await callCompletion([
            {
                role: "user",
                content:
                    "The following text should be a JSON object but is malformed or wrapped in extra text. " +
                    "Return ONLY the corrected, valid JSON object. No markdown. No explanation. No code fences.\n\n" +
                    raw,
            },
        ]);

        return parseJsonFromLLMResponse(response);
    } catch {
        return null;
    }
}

// ─── Internal ────────────────────────────────────────────────────────────────

async function callCompletion(
    messages: any[],
    opts: { signal?: AbortSignal } = {},
): Promise<string> {
    logger.debug(`[LLM] Using OpenRouterProvider for ${config.LLM_MODEL}`);

    return openRouterProvider.generateSync(messages, config.LLM_MODEL, {
        abortSignal: opts.signal,
    });
}

// ─── LLM Service ──────────────────────────────────────────────────────────────

export const LLMService = {
    /**
     * Check if the LLM provider is available.
     */
    async isAvailable(): Promise<boolean> {
        return openRouterProvider.isAvailable();
    },

    /**
     * Extracting structured fields from a document image/PDF using a vision LLM.
     * Implements all reliability requirements:
     *   1. Malformed JSON extraction  (boundary approach)
     *   2. Parse failure recovery     (repair prompt)
     *   3. Timeout handling           (AbortController)
     *   4. LOW confidence retry       (focused re-prompt)
     *   5. Never discard              (rawResponse always preserved)
     */
    async extractDocument(
        params: ExtractionParams,
    ): Promise<LLMExtractionResult> {
        const { fileBuffer, mimeType, filename } = params;

        const base64 = fileBuffer.toString("base64");
        const imageUrl = `data:${mimeType};base64,${base64}`;

        const controller = new AbortController();
        const timeoutId = setTimeout(
            () => controller.abort(),
            config.LLM_TIMEOUT_MS,
        );

        let rawResponse = "";
        logger.info(`[LLM] Starting extraction for ${filename} (${mimeType})`);

        try {
            rawResponse = await callCompletion(
                [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: EXTRACTION_PROMPT },
                            {
                                type: "image_url",
                                image_url: { url: imageUrl },
                            },
                        ],
                    },
                ],
                { signal: controller.signal },
            );

            clearTimeout(timeoutId);

            let parsed = parseJsonFromLLMResponse(
                rawResponse,
            ) as LLMExtractionPayload | null;
            let repaired = false;

            // ── Repair attempt ──────────────────────────────────────────────
            if (parsed === null) {
                const repairedResult = await repairJson(rawResponse);
                parsed = repairedResult as LLMExtractionPayload | null;
                repaired = parsed !== null;
            }

            // ── LOW confidence retry ────────────────────────────────────────
            if (parsed?.detection?.confidence === "LOW") {
                const focusedPrompt = buildFocusedPrompt(filename, mimeType);
                try {
                    const retryRaw = await callCompletion(
                        [
                            {
                                role: "user",
                                content: [
                                    { type: "text", text: focusedPrompt },
                                    {
                                        type: "image_url",
                                        image_url: { url: imageUrl },
                                    },
                                ],
                            },
                        ],
                        { signal: controller.signal },
                    );

                    const retryParsed = parseJsonFromLLMResponse(
                        retryRaw,
                    ) as LLMExtractionPayload | null;

                    // Use retry result only if confidence improved
                    if (
                        retryParsed !== null &&
                        (retryParsed.detection?.confidence === "HIGH" ||
                            retryParsed.detection?.confidence === "MEDIUM")
                    ) {
                        parsed = retryParsed;
                        rawResponse = retryRaw;
                    }
                } catch {
                    // Retry failed — keep original parsed result
                }
            }

            const confidence = parsed?.detection?.confidence ?? null;
            logger.info(
                `[LLM] Extraction success: confidence=${confidence} repaired=${repaired}`,
            );

            return {
                parsed,
                rawResponse,
                confidence,
                repaired,
                timedOut: false,
            };
        } catch (err: unknown) {
            clearTimeout(timeoutId);

            const isAbort =
                err instanceof Error &&
                (err.name === "AbortError" || err.message.includes("abort"));

            logger.error(
                `[LLM] Extraction failure: timedOut=${isAbort}`,
                err instanceof Error ? err.stack : err,
            );

            return {
                parsed: null,
                rawResponse,
                timedOut: isAbort,
                repaired: false,
                confidence: null,
            };
        }
    },

    /**
     * Cross-document compliance validation via LLM.
     * Returns LLMValidationResult; never throws.
     */
    async validateDocuments(
        documents: ValidationDocInput[],
        sessionId: string,
    ): Promise<LLMValidationResult> {
        const prompt = buildValidationPrompt(documents, sessionId);

        let rawResponse = "";

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(
                () => controller.abort(),
                config.LLM_TIMEOUT_MS,
            );

            rawResponse = await callCompletion(
                [{ role: "user", content: prompt }],
                { signal: controller.signal },
            );

            clearTimeout(timeoutId);

            let parsed = parseJsonFromLLMResponse(
                rawResponse,
            ) as LLMValidationPayload | null;

            // Attempt repair if needed
            if (parsed === null) {
                const repaired = await repairJson(rawResponse);
                parsed = repaired as LLMValidationPayload | null;
            }

            return { parsed, rawResponse };
        } catch {
            return { parsed: null, rawResponse };
        }
    },
};
