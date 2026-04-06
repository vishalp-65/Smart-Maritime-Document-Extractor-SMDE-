import { AppDataSource } from "../dataSource";
import { Extraction } from "../entities/Extraction";
import type {
    ExtractionStatus,
    SupportedMimeType,
    ConfidenceLevel,
    ErrorCode,
    LLMExtractionPayload,
    LLMDocumentField,
    LLMFlag,
} from "../../types";

const repo = () => AppDataSource.getRepository(Extraction);

// ─── Insert ───────────────────────────────────────────────────────────────────

export interface CreateExtractionInput {
    id: string;
    sessionId: string;
    jobId: string | null;
    fileHash: string;
    filename: string;
    mimeType: SupportedMimeType;
    status: ExtractionStatus;
    fileData?: Buffer | null;
}

export async function insertExtraction(
    data: CreateExtractionInput,
): Promise<Extraction> {
    const entity = repo().create({
        id: data.id,
        sessionId: data.sessionId,
        jobId: data.jobId,
        fileHash: data.fileHash,
        filename: data.filename,
        mimeType: data.mimeType,
        status: data.status,
        fileData: data.fileData,
    });
    return repo().save(entity);
}

// ─── Update after LLM completion ─────────────────────────────────────────────

export interface ExtractionSuccessUpdate {
    payload: LLMExtractionPayload;
    rawLlmResponse: string;
    processingTimeMs: number;
    repaired: boolean;
}

export async function markExtractionComplete(
    id: string,
    data: ExtractionSuccessUpdate,
): Promise<void> {
    const { payload } = data;
    const expiry = payload.validity.dateOfExpiry;
    const isExpiryString =
        expiry &&
        expiry !== "No Expiry" &&
        expiry !== "Lifetime" &&
        expiry !== "N/A" &&
        expiry !== "None";

    let expiryDate: Date | null = null;
    if (isExpiryString) {
        const d = new Date(expiry!);
        if (!isNaN(d.getTime())) {
            expiryDate = d;
        }
    }

    const now = new Date();
    const isExpired = expiryDate ? expiryDate < now : false;
    const daysUntilExpiry = expiryDate
        ? Math.floor((expiryDate.getTime() - now.getTime()) / 86400000)
        : null;

    await repo().update(id, {
        status: "COMPLETE",
        documentType: payload.detection.documentType,
        documentName: payload.detection.documentName,
        category: payload.detection.category,
        applicableRole: payload.detection.applicableRole,
        isRequired: payload.detection.isRequired,
        detectionReason: payload.detection.detectionReason,
        confidence: payload.detection.confidence,
        holderName: payload.holder.fullName,
        dateOfBirth: payload.holder.dateOfBirth,
        holderNationality: payload.holder.nationality,
        passportNumber: payload.holder.passportNumber,
        sirbNumber: payload.holder.sirbNumber,
        holderRank: payload.holder.rank,
        holderPhoto: payload.holder.photo,
        fieldsJson: payload.fields as unknown as object[],
        dateOfIssue: payload.validity.dateOfIssue,
        dateOfExpiry: expiry !== null ? String(expiry) : null,
        isExpired,
        daysUntilExpiry,
        revalidationRequired: payload.validity.revalidationRequired,
        issuingAuthority: payload.compliance.issuingAuthority,
        regulationReference: payload.compliance.regulationReference,
        imoModelCourse: payload.compliance.imoModelCourse,
        limitations: payload.compliance.limitations,
        complianceJson: payload.compliance as unknown as object,
        fitnessResult:
            payload.medicalData.fitnessResult === "N/A"
                ? null
                : payload.medicalData.fitnessResult,
        drugTestResult:
            payload.medicalData.drugTestResult === "N/A"
                ? null
                : payload.medicalData.drugTestResult,
        medicalRestrictions: payload.medicalData.restrictions,
        medicalNotes: payload.medicalData.specialNotes,
        flagsJson: payload.flags as unknown as object[],
        summary: payload.summary,
        rawLlmResponse: data.rawLlmResponse,
        repaired: data.repaired,
        processingTimeMs: data.processingTimeMs,
    });
}

export async function markExtractionFailed(
    id: string,
    errorCode: ErrorCode,
    errorMessage: string,
    rawLlmResponse: string,
    processingTimeMs: number,
): Promise<void> {
    await repo().update(id, {
        status: "FAILED",
        errorCode,
        errorMessage,
        rawLlmResponse,
        processingTimeMs,
    });
}

// ─── Queries ──────────────────────────────────────────────────────────────────

export async function findExtractionByHash(
    sessionId: string,
    fileHash: string,
): Promise<Extraction | null> {
    return repo().findOne({
        where: { sessionId, fileHash },
    });
}

export async function findExtractionsBySession(
    sessionId: string,
): Promise<Extraction[]> {
    return repo().find({
        where: { sessionId },
        order: { createdAt: "ASC" },
    });
}

export async function findCompleteExtractionsBySession(
    sessionId: string,
): Promise<Extraction[]> {
    return repo().find({
        where: { sessionId, status: "COMPLETE" },
        order: { createdAt: "ASC" },
    });
}

export async function findExtractionById(
    id: string,
): Promise<Extraction | null> {
    return repo().findOneBy({ id });
}

export async function findExtractionWithData(
    id: string,
): Promise<Extraction | null> {
    return repo().findOne({
        where: { id },
        select: ["id", "fileData", "mimeType", "filename", "sessionId", "fileHash"],
    });
}

export async function clearFileData(id: string): Promise<void> {
    await repo().update(id, { fileData: null });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function extractionFlags(e: Extraction): LLMFlag[] {
    const raw = (e.flagsJson as (LLMFlag | null)[] | null) ?? [];
    return raw.filter((f): f is LLMFlag => f !== null && typeof f === "object" && "severity" in f);
}

export function extractionFields(e: Extraction): LLMDocumentField[] {
    const raw = (e.fieldsJson as (LLMDocumentField | null)[] | null) ?? [];
    return raw.filter((f): f is LLMDocumentField => f !== null && typeof f === "object" && "key" in f);
}

export function computeOverallHealth(
    extractions: Extraction[],
): "OK" | "WARN" | "CRITICAL" {
    const now = new Date();
    const ninetyDays = 90 * 24 * 60 * 60 * 1000;

    for (const e of extractions) {
        const flags = extractionFlags(e);
        if (flags.some((f) => f.severity === "CRITICAL")) return "CRITICAL";
        if (e.isExpired && e.isRequired) return "CRITICAL";
    }

    for (const e of extractions) {
        const flags = extractionFlags(e);
        if (flags.some((f) => f.severity === "HIGH" || f.severity === "MEDIUM"))
            return "WARN";
        if (e.dateOfExpiry && !e.isExpired) {
            const expDate = new Date(e.dateOfExpiry);
            if (
                !isNaN(expDate.getTime()) &&
                expDate.getTime() - now.getTime() < ninetyDays
            )
                return "WARN";
        }
    }

    return "OK";
}
