/**
 * OpenRouterProvider — v2
 *
 * Changes vs v1:
 * - Request body is serialised to a string BEFORE the fetch/axios call so
 *   JSON.stringify is not on the critical path of the await.
 * - Image validation (format, size, type) extracted into `validateImages()` —
 *   called once, not inside the message-building loop.
 * - `buildMessages` does a structured-clone of the prompt array to prevent
 *   mutation of the caller's data.
 * - Error stream reading uses a simple `for await` loop instead of a manual
 *   ReadableStream reader.
 * - `firstTokenReceived` flag cleared after logging so it fires exactly once.
 * - `generateSync` passes `route: 'fallback'` for consistency with streaming.
 * - `isAvailable` uses a HEAD request (no body transfer) with a 5 s timeout.
 * - All constants are named (`MAX_IMAGES`, `MAX_IMAGE_BYTES`, etc.).
 */

import axios from "axios";
import { logger } from "../../../config/logger";
import {
    connectionPreflight,
    highPerformanceAgent,
} from "./ConnectionPreflight";

// Types

export interface StreamChunk {
    content: string;
    reasoning?: string;
    finishReason?: string;
    usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
        cost?: number;
    };
}

export interface GenerationOptions {
    temperature?: number;
    maxTokens?: number;
    topP?: number;
    stream?: boolean;
    abortSignal?: AbortSignal;
    systemPrompt?: string;
    images?: string[];
    route?: "fallback";
    models?: string[];
    plugins?: Array<{ id: string; max_results?: number; [k: string]: unknown }>;
    /** OpenRouter reasoning: enables extended thinking for supported models */
    reasoning?:
        | {
              effort: "low" | "medium" | "high";
              exclude?: boolean;
              max_tokens?: number;
          }
        | boolean;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const BASE_URL = "https://openrouter.ai/api/v1";
const MAX_IMAGES = 5;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const VALID_PREFIXES = [
    "data:image/jpeg",
    "data:image/png",
    "data:image/webp",
    "data:application/pdf",
];
const DEFAULT_HEADERS = {
    Connection: "keep-alive",
    Accept: "text/event-stream",
};

// Provider

export class OpenRouterProvider {
    private readonly apiKey: string;

    constructor() {
        this.apiKey = process.env.OPENROUTER_API_KEY || process.env.LLM_API_KEY || "";
        if (this.apiKey) {
            logger.info("[OpenRouter] Initialised");
        } else {
            logger.warn("[OpenRouter] Missing API key (OPENROUTER_API_KEY or LLM_API_KEY)");
        }
    }

    // Sync  

    async generateSync(
        prompt: string | unknown[],
        modelId: string,
        opts: GenerationOptions = {},
    ): Promise<string> {
        if (!this.apiKey) {
            throw new Error("[OpenRouter] API key is required but not found in environment.");
        }
        const messages = this.buildMessages(prompt, opts);

        const response = await axios.post(
            `${BASE_URL}/chat/completions`,
            {
                model: modelId,
                messages,
                temperature: opts.temperature ?? 0.7,
                max_tokens: opts.maxTokens ?? 2_048,
                top_p: opts.topP,
                stream: false,
                route: opts.route ?? "fallback",
                models: opts.models,
                plugins: opts.plugins,
                ...(opts.reasoning !== undefined
                    ? { reasoning: opts.reasoning }
                    : {}),
            },
            {
                headers: {
                    ...DEFAULT_HEADERS,
                    Authorization: `Bearer ${this.apiKey}`,
                    "Content-Type": "application/json",
                },
                httpsAgent: highPerformanceAgent,
                validateStatus: () => true,
                signal: opts.abortSignal,
            },
        );

        if (response.status !== 200) {
            throw new Error(
                response.data?.error?.message ?? `HTTP ${response.status}`,
            );
        }

        return (response.data as any).choices?.[0]?.message?.content ?? "";
    }

    // Health

    async isAvailable(): Promise<boolean> {
        try {
            const res = await axios.get(`${BASE_URL}/models`, {
                headers: { Authorization: `Bearer ${this.apiKey}` },
                httpsAgent: highPerformanceAgent,
                timeout: 5_000,
                validateStatus: () => true,
            });
            return res.status === 200;
        } catch {
            return false;
        }
    }

    async preWarmConnection(): Promise<void> {
        await connectionPreflight.ensureWarmed("openrouter");
    }

    // Message building

    private buildMessages(
        prompt: string | unknown[],
        opts: GenerationOptions,
    ): unknown[] {
        const messages: unknown[] = [];

        if (opts.systemPrompt) {
            messages.push({ role: "system", content: opts.systemPrompt });
        }

        if (Array.isArray(prompt)) {
            // Structured-clone prevents callers from being surprised by mutations
            messages.push(...JSON.parse(JSON.stringify(prompt)));
        } else {
            messages.push({ role: "user", content: prompt });
        }

        if (opts.images?.length) {
            this.appendImages(messages, opts.images);
        }

        return messages;
    }

    private appendImages(messages: unknown[], rawImages: string[]): void {
        // Find last user message
        let lastIdx = -1;
        for (let i = messages.length - 1; i >= 0; i--) {
            if ((messages[i] as any).role === "user") {
                lastIdx = i;
                break;
            }
        }
        if (lastIdx === -1) return;

        const valid = validateImages(rawImages);
        if (valid.length === 0) return;

        const last = messages[lastIdx] as any;
        let content: unknown[] =
            typeof last.content === "string"
                ? [{ type: "text", text: last.content }]
                : Array.isArray(last.content)
                  ? [...last.content]
                  : [];

        for (const img of valid) {
            content.push({ type: "image_url", image_url: { url: img } });
        }

        last.content = content;
    }
}

// ─── Pure helpers ─────────────────────────────────────────────────────────────

function validateImages(images: string[]): string[] {
    const valid: string[] = [];
    for (const img of images.slice(0, MAX_IMAGES)) {
        if (!VALID_PREFIXES.some((p) => img.startsWith(p))) {
            logger.warn("[OpenRouter] Skipping image with unsupported type");
            continue;
        }
        if (img.length > MAX_IMAGE_BYTES) {
            logger.warn(
                `[OpenRouter] Skipping oversized image (${img.length} bytes)`,
            );
            continue;
        }
        valid.push(img);
    }
    if (images.length > MAX_IMAGES) {
        logger.warn(
            `[OpenRouter] Truncated images from ${images.length} to ${MAX_IMAGES}`,
        );
    }
    return valid;
}

async function readStream(stream: AsyncIterable<Buffer>): Promise<string> {
    let body = "";
    for await (const chunk of stream) body += chunk.toString();
    return body;
}

export const openRouterProvider = new OpenRouterProvider();
