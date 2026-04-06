import type { Extraction } from "../db/entities/Extraction";
import type {
    ExtractionApiResponse,
    LLMDocumentField,
    LLMFlag,
    ValidityResponse,
    MedicalDataResponse,
    LLMComplianceInfo,
} from "../types";
import { extractionFields, extractionFlags } from "../db/repositories/extractions";

export function toExtractionApiResponse(e: Extraction): ExtractionApiResponse {
    const fields = extractionFields(e) as LLMDocumentField[];
    const flags = extractionFlags(e) as LLMFlag[];

    const validity: ValidityResponse = {
        dateOfIssue: e.dateOfIssue,
        dateOfExpiry: e.dateOfExpiry,
        isExpired: e.isExpired,
        daysUntilExpiry: e.daysUntilExpiry,
        revalidationRequired: e.revalidationRequired,
    };

    const medical: MedicalDataResponse = {
        fitnessResult: e.fitnessResult,
        drugTestResult: e.drugTestResult,
        restrictions: e.medicalRestrictions,
        specialNotes: e.medicalNotes,
        expiryDate: e.dateOfExpiry,
    };

    const compliance = e.complianceJson as LLMComplianceInfo | null;

    return {
        id: e.id,
        sessionId: e.sessionId,
        fileName: e.filename,
        documentType: e.documentType,
        documentName: e.documentName,
        applicableRole: e.applicableRole,
        category: e.category,
        confidence: e.confidence,
        holderName: e.holderName,
        dateOfBirth: e.dateOfBirth,
        sirbNumber: e.sirbNumber,
        passportNumber: e.passportNumber,
        fields,
        validity,
        compliance,
        medicalData: medical,
        flags,
        isExpired: e.isExpired,
        processingTimeMs: e.processingTimeMs,
        summary: e.summary,
        createdAt: e.createdAt.toISOString(),
    };
}
