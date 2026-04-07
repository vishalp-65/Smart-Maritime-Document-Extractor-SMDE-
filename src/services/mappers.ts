import type { Extraction } from "../db/entities/Extraction";
import type {
    ExtractionApiResponse,
    LLMDocumentField,
    LLMFlag,
    ValidityResponse,
    MedicalDataResponse,
    LLMComplianceInfo,
    LLMExtractionPayload,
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

/**
 * Reconstructs the full LLM extraction result from a stored database entity.
 * Used for cross-document consistency validation calls.
 */
export function toLLMExtractionPayload(e: Extraction): LLMExtractionPayload {
    return {
        detection: {
            documentType: e.documentType ?? "OTHER",
            documentName: e.documentName ?? "",
            category: (e.category ?? "OTHER") as LLMExtractionPayload["detection"]["category"],
            applicableRole: (e.applicableRole ?? "N/A") as LLMExtractionPayload["detection"]["applicableRole"],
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
            fitnessResult: (e.fitnessResult ?? "N/A") as LLMExtractionPayload["medicalData"]["fitnessResult"],
            drugTestResult: (e.drugTestResult ?? "N/A") as LLMExtractionPayload["medicalData"]["drugTestResult"],
            restrictions: e.medicalRestrictions,
            specialNotes: e.medicalNotes,
            expiryDate: e.dateOfExpiry,
        },
        flags: extractionFlags(e),
        summary: e.summary ?? "",
    };
}
