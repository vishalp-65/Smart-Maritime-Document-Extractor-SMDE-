import { Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { findSession } from "../db/repositories/sessions";
import { findCompleteExtractionsBySession } from "../db/repositories/extractions";
import {
    insertValidationSuccess,
    insertValidationFailure,
} from "../db/repositories/validations";
import { LLMService } from "../services/llm";
import type {
    ValidationDocInput,
    ValidationApiResponse,
    LLMExtractionPayload,
} from "../types";

export async function validateSession(
    req: Request,
    res: Response,
): Promise<void> {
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

    const completeExtractions =
        await findCompleteExtractionsBySession(sessionId);

    if (completeExtractions.length < 2) {
        res.status(400).json({
            error: "INSUFFICIENT_DOCUMENTS",
            message: `Validation requires at least 2 complete extractions. Found: ${completeExtractions.length}`,
            retryAfterMs: null,
        });
        return;
    }

    // Build ValidationDocInput from stored extraction data
    const documents: ValidationDocInput[] = completeExtractions
        .filter((e) => e.complianceJson !== null) // only fully processed
        .map((e) => ({
            extractionId: e.id,
            filename: e.filename,
            // Reconstruct LLMExtractionPayload from flat columns
            payload: {
                detection: {
                    documentType: e.documentType ?? "OTHER",
                    documentName: e.documentName ?? "",
                    category: (e.category ??
                        "OTHER") as LLMExtractionPayload["detection"]["category"],
                    applicableRole: (e.applicableRole ??
                        "N/A") as LLMExtractionPayload["detection"]["applicableRole"],
                    isRequired: e.isRequired ?? false,
                    confidence: e.confidence ?? "LOW",
                    detectionReason: e.detectionReason ?? "",
                },
                holder: {
                    fullName: e.holderName,
                    dateOfBirth: e.dateOfBirth,
                    nationality: e.holderNationality,
                    passportNumber: e.passportNumber,
                    sirbNumber: e.sirbNumber,
                    rank: e.holderRank,
                    photo: (e.holderPhoto ?? "ABSENT") as "PRESENT" | "ABSENT",
                },
                fields: (e.fieldsJson ?? []) as LLMExtractionPayload["fields"],
                validity: {
                    dateOfIssue: e.dateOfIssue,
                    dateOfExpiry: e.dateOfExpiry as string | null,
                    isExpired: e.isExpired,
                    daysUntilExpiry: e.daysUntilExpiry,
                    revalidationRequired: e.revalidationRequired,
                },
                compliance: (e.complianceJson ?? {
                    issuingAuthority: "",
                    regulationReference: null,
                    imoModelCourse: null,
                    recognizedAuthority: true,
                    limitations: null,
                }) as LLMExtractionPayload["compliance"],
                medicalData: {
                    fitnessResult: (e.fitnessResult ??
                        "N/A") as LLMExtractionPayload["medicalData"]["fitnessResult"],
                    drugTestResult: (e.drugTestResult ??
                        "N/A") as LLMExtractionPayload["medicalData"]["drugTestResult"],
                    restrictions: e.medicalRestrictions,
                    specialNotes: e.medicalNotes,
                    expiryDate: e.dateOfExpiry,
                },
                flags: (e.flagsJson ?? []) as LLMExtractionPayload["flags"],
                summary: e.summary ?? "",
            } satisfies LLMExtractionPayload,
        }));

    const result = await LLMService.validateDocuments(documents, sessionId);
    const validationId = uuidv4();
    const validatedAt = new Date().toISOString();

    if (result.parsed === null) {
        await insertValidationFailure({
            id: validationId,
            sessionId,
            errorCode: "LLM_JSON_PARSE_FAIL",
            rawLlmResponse: result.rawResponse,
        });

        res.status(422).json({
            error: "LLM_JSON_PARSE_FAIL",
            message:
                "Validation extraction failed after retry. The raw response has been stored for review.",
            retryAfterMs: null,
        });
        return;
    }

    await insertValidationSuccess({
        id: validationId,
        sessionId,
        payload: result.parsed,
        rawLlmResponse: result.rawResponse,
    });

    const body: ValidationApiResponse = {
        sessionId,
        holderProfile: result.parsed.holderProfile,
        consistencyChecks: result.parsed.consistencyChecks,
        missingDocuments: result.parsed.missingDocuments,
        expiringDocuments: result.parsed.expiringDocuments,
        medicalFlags: result.parsed.medicalFlags,
        overallStatus: result.parsed.overallStatus,
        overallScore: result.parsed.overallScore,
        summary: result.parsed.summary,
        recommendations: result.parsed.recommendations,
        validatedAt,
    };

    res.status(200).json(body);
}
