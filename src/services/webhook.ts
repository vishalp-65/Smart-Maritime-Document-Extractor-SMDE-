import axios from "axios";
import crypto from "crypto";
import { config } from "../config";
import { logger } from "../config/logger";
import type { JobStatusResponse } from "../types";

/**
 * Sends a job result to a specified webhook URL with an HMAC-SHA256 signature.
 * The signature is stored in the 'X-Hub-Signature-256' header.
 */
export async function sendWebhook(
    url: string,
    payload: JobStatusResponse,
): Promise<void> {
    try {
        const body = JSON.stringify(payload);
        const signature = crypto
            .createHmac("sha256", config.WEBHOOK_SECRET)
            .update(body)
            .digest("hex");

        logger.info(`[Webhook] Sending result to ${url} (Signature: sha256=${signature.slice(0, 8)}...)`);

        await axios.post(url, body, {
            headers: {
                "Content-Type": "application/json",
                "X-Hub-Signature-256": `sha256=${signature}`,
                "User-Agent": `SMDE-Webhook/${config.APP_VERSION}`,
            },
            timeout: 10000, // 10s timeout
        });

        logger.info(`[Webhook] Successfully delivered to ${url}`);
    } catch (err) {
        if (axios.isAxiosError(err)) {
            logger.error(
                `[Webhook] Delivery failed to ${url}: ${err.response?.status || err.code} ${err.message}`,
            );
        } else {
            logger.error(`[Webhook] Unexpected fault sending to ${url}:`, err);
        }
    }
}
