import { Request, Response } from "express";
import { findSession } from "../db/repositories/sessions";
import {
    findExtractionsBySession,
    extractionFlags,
    computeOverallHealth,
} from "../db/repositories/extractions";
import type { SessionResponse, SessionDocumentSummary, LLMFlag } from "../types";

export async function getSession(req: Request, res: Response): Promise<void> {
    const { sessionId } = req.params as { sessionId: string };

    const session = await findSession(sessionId);
    if (!session) {
        res.status(404).json({
            error: "SESSION_NOT_FOUND",
            message: `Session ${sessionId} not found`,
            retryAfterMs: null,
        });
        return;
    }

    const extractions = await findExtractionsBySession(sessionId);
    const overallHealth = computeOverallHealth(extractions);

    // Detect majority role
    const roles = extractions
        .map((e) => e.applicableRole)
        .filter((r) => r && r !== "N/A" && r !== "BOTH");
    const roleCounts: Record<string, number> = {};
    for (const r of roles) {
        if (r) roleCounts[r] = (roleCounts[r] ?? 0) + 1;
    }
    const detectedRole =
        Object.entries(roleCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
        null;

    const pendingJobs = extractions
        .filter((e) => e.status === "QUEUED" || e.status === "PROCESSING")
        .map((e) => e.jobId)
        .filter(Boolean) as string[];

    const documents: SessionDocumentSummary[] = extractions.map((e) => {
        const flags = extractionFlags(e) as LLMFlag[];
        return {
            id: e.id,
            fileName: e.filename,
            documentType: e.documentType,
            applicableRole: e.applicableRole,
            holderName: e.holderName,
            confidence: e.confidence,
            isExpired: e.isExpired,
            flagCount: flags.length,
            criticalFlagCount: flags.filter((f) => f.severity === "CRITICAL")
                .length,
            createdAt: e.createdAt.toISOString(),
        };
    });

    const body: SessionResponse = {
        sessionId,
        documentCount: extractions.length,
        detectedRole,
        overallHealth,
        documents,
        pendingJobs,
    };

    res.status(200).json(body);
}
