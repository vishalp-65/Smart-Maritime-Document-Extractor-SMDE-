import { Request, Response } from "express";
import { findSession } from "../db/repositories/sessions";
import {
    findExtractionsBySession,
    extractionFlags,
} from "../db/repositories/extractions";
import { findLatestValidation } from "../db/repositories/validations";
import type {
    ComplianceReport,
    ReportDocument,
    ComplianceReportStats,
    LLMFlag,
    LLMValidationPayload,
    HolderProfile,
} from "../types";
import type { Extraction } from "../db/entities/Extraction";

const NINETY_DAYS_MS = 90 * 24 * 60 * 60 * 1000;

function buildReportDocument(e: Extraction): ReportDocument {
    const flags = extractionFlags(e) as LLMFlag[];
    return {
        extractionId: e.id,
        fileName: e.filename,
        documentType: e.documentType,
        documentName: e.documentName,
        applicableRole: e.applicableRole,
        status: e.status,
        confidence: e.confidence,
        holderName: e.holderName,
        isExpired: e.isExpired,
        dateOfExpiry: e.dateOfExpiry,
        daysUntilExpiry: e.daysUntilExpiry,
        flags,
        criticalFlags: flags.filter((f) => f.severity === "CRITICAL"),
        createdAt: e.createdAt.toISOString(),
    };
}

function buildStats(extractions: Extraction[]): ComplianceReportStats {
    const now = Date.now();
    return {
        totalDocuments: extractions.length,
        complete: extractions.filter((e) => e.status === "COMPLETE").length,
        failed: extractions.filter((e) => e.status === "FAILED").length,
        pending: extractions.filter(
            (e) => e.status === "QUEUED" || e.status === "PROCESSING",
        ).length,
        expired: extractions.filter((e) => e.isExpired).length,
        expiringSoon: extractions.filter((e) => {
            if (!e.dateOfExpiry || e.isExpired) return false;
            const exp = new Date(e.dateOfExpiry).getTime();
            return !isNaN(exp) && exp - now < NINETY_DAYS_MS && exp > now;
        }).length,
    };
}

function deriveHolderProfile(extractions: Extraction[]): HolderProfile | null {
    // Take the first complete extraction with a holder name
    const withName = extractions.find(
        (e) => e.status === "COMPLETE" && e.holderName,
    );
    if (!withName) return null;
    return {
        fullName: withName.holderName,
        nationality: withName.holderNationality,
        rank: withName.holderRank,
        dateOfBirth: withName.dateOfBirth,
        sirbNumber: withName.sirbNumber,
        passportNumber: withName.passportNumber,
    };
}

export async function getReport(req: Request, res: Response): Promise<void> {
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

    const [extractions, latestValidation] = await Promise.all([
        findExtractionsBySession(sessionId),
        findLatestValidation(sessionId),
    ]);

    const documents = extractions.map(buildReportDocument);
    const stats = buildStats(extractions);
    const holderProfile =
        latestValidation?.resultJson != null
            ? (latestValidation.resultJson as unknown as LLMValidationPayload)
                  .holderProfile
            : deriveHolderProfile(extractions);

    // No validation yet
    if (!latestValidation || !latestValidation.resultJson) {
        const report: ComplianceReport = {
            sessionId,
            generatedAt: new Date().toISOString(),
            overallStatus: "PENDING",
            overallScore: null,
            hireRecommendation: "PENDING",
            holderProfile,
            summary:
                latestValidation?.status === "FAILED"
                    ? "Validation was attempted but failed. Please retry."
                    : "Validation has not been performed yet. Submit POST /api/sessions/{sessionId}/validate to generate compliance assessment.",
            documents,
            consistencyChecks: [],
            missingDocuments: [],
            expiringDocuments: [],
            medicalFlags: [],
            recommendations: [],
            stats,
            lastValidatedAt: latestValidation?.createdAt?.toISOString() ?? null,
        };
        res.status(200).json(report);
        return;
    }

    // Build from validation result
    const v = latestValidation.resultJson as unknown as LLMValidationPayload;

    const hireMap: Record<string, ComplianceReport["hireRecommendation"]> = {
        APPROVED: "HIRE",
        CONDITIONAL: "CONDITIONAL_HIRE",
        REJECTED: "NO_HIRE",
    };

    const report: ComplianceReport = {
        sessionId,
        generatedAt: new Date().toISOString(),
        overallStatus: latestValidation.overallStatus ?? "PENDING",
        overallScore: latestValidation.overallScore,
        hireRecommendation:
            hireMap[latestValidation.overallStatus ?? ""] ?? "PENDING",
        holderProfile,
        summary: v.summary,
        documents,
        consistencyChecks: v.consistencyChecks,
        missingDocuments: v.missingDocuments,
        expiringDocuments: v.expiringDocuments,
        medicalFlags: v.medicalFlags,
        recommendations: v.recommendations,
        stats,
        lastValidatedAt: latestValidation.createdAt.toISOString(),
    };

    res.status(200).json(report);
}
