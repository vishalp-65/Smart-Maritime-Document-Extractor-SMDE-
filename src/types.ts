// ─── Primitive / Enum Types ───────────────────────────────────────────────────

export type ErrorCode =
    | "UNSUPPORTED_FORMAT"
    | "INSUFFICIENT_DOCUMENTS"
    | "FILE_TOO_LARGE"
    | "SESSION_NOT_FOUND"
    | "JOB_NOT_FOUND"
    | "JOB_NOT_RETRYABLE"
    | "LLM_JSON_PARSE_FAIL"
    | "RATE_LIMITED"
    | "VALIDATION_ERROR"
    | "INTERNAL_ERROR";

export type ExtractionStatus = "QUEUED" | "PROCESSING" | "COMPLETE" | "FAILED";
export type JobStatus = "QUEUED" | "PROCESSING" | "COMPLETE" | "FAILED";
export type SupportedMimeType = "image/jpeg" | "image/png" | "application/pdf";
export type ConfidenceLevel = "HIGH" | "MEDIUM" | "LOW";
export type OverallHealth = "OK" | "WARN" | "CRITICAL";

// ─── LLM Extraction Response (from assignment prompt spec) ────────────────────

export interface LLMDocumentField {
    key: string;
    label: string;
    value: string;
    importance: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
    status: "OK" | "EXPIRED" | "WARNING" | "MISSING" | "N/A";
}

export interface LLMValidityInfo {
    dateOfIssue: string | null;
    dateOfExpiry: string | "No Expiry" | "Lifetime" | null;
    isExpired: boolean;
    daysUntilExpiry: number | null;
    revalidationRequired: boolean | null;
}

export interface LLMComplianceInfo {
    issuingAuthority: string;
    regulationReference: string | null;
    imoModelCourse: string | null;
    recognizedAuthority: boolean;
    limitations: string | null;
}

export interface LLMMedicalData {
    fitnessResult: "FIT" | "UNFIT" | "N/A";
    drugTestResult: "NEGATIVE" | "POSITIVE" | "N/A";
    restrictions: string | null;
    specialNotes: string | null;
    expiryDate: string | null;
}

export interface LLMFlag {
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
    message: string;
}

export interface LLMExtractionPayload {
    detection: {
        documentType: string;
        documentName: string;
        category:
            | "IDENTITY"
            | "CERTIFICATION"
            | "STCW_ENDORSEMENT"
            | "MEDICAL"
            | "TRAINING"
            | "FLAG_STATE"
            | "OTHER";
        applicableRole: "DECK" | "ENGINE" | "BOTH" | "N/A";
        isRequired: boolean;
        confidence: ConfidenceLevel;
        detectionReason: string;
    };
    holder: {
        fullName: string | null;
        dateOfBirth: string | null;
        nationality: string | null;
        passportNumber: string | null;
        sirbNumber: string | null;
        rank: string | null;
        photo: "PRESENT" | "ABSENT";
    };
    fields: LLMDocumentField[];
    validity: LLMValidityInfo;
    compliance: LLMComplianceInfo;
    medicalData: LLMMedicalData;
    flags: LLMFlag[];
    summary: string;
}

// ─── LLM Validation Response ──────────────────────────────────────────────────

export interface HolderProfile {
    fullName: string | null;
    nationality: string | null;
    rank: string | null;
    dateOfBirth: string | null;
    sirbNumber: string | null;
    passportNumber: string | null;
}

export interface ConsistencyCheck {
    field: string;
    status: "PASS" | "FAIL" | "WARN";
    documents: string[];
    foundValues: string[];
    detail: string;
}

export interface MissingDocument {
    documentType: string;
    reason: string;
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
}

export interface ExpiringDocument {
    documentId: string;
    documentType: string;
    expiryDate: string;
    daysUntilExpiry: number;
}

export interface MedicalFlag {
    severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
    message: string;
    documentId: string | null;
}

export interface LLMValidationPayload {
    holderProfile: HolderProfile;
    consistencyChecks: ConsistencyCheck[];
    missingDocuments: MissingDocument[];
    expiringDocuments: ExpiringDocument[];
    medicalFlags: MedicalFlag[];
    overallStatus: "APPROVED" | "CONDITIONAL" | "REJECTED";
    overallScore: number;
    summary: string;
    recommendations: string[];
}

// ─── API Response Types ───────────────────────────────────────────────────────

export interface ValidityResponse {
    dateOfIssue: string | null;
    dateOfExpiry: string | null;
    isExpired: boolean;
    daysUntilExpiry: number | null;
    revalidationRequired: boolean | null;
}

export interface MedicalDataResponse {
    fitnessResult: string | null;
    drugTestResult: string | null;
    restrictions: string | null;
    specialNotes: string | null;
    expiryDate: string | null;
}

export interface ExtractionApiResponse {
    id: string;
    sessionId: string;
    fileName: string;
    documentType: string | null;
    documentName: string | null;
    applicableRole: string | null;
    category: string | null;
    confidence: ConfidenceLevel | null;
    holderName: string | null;
    dateOfBirth: string | null;
    sirbNumber: string | null;
    passportNumber: string | null;
    fields: LLMDocumentField[];
    validity: ValidityResponse;
    compliance: LLMComplianceInfo | null;
    medicalData: MedicalDataResponse;
    flags: LLMFlag[];
    isExpired: boolean;
    processingTimeMs: number | null;
    summary: string | null;
    createdAt: string;
}

export interface AsyncJobResponse {
    jobId: string;
    sessionId: string;
    status: "QUEUED";
    pollUrl: string;
    estimatedWaitMs: number;
    webhookUrl?: string | null;
}

export interface JobStatusResponse {
    jobId: string;
    status: JobStatus;
    queuePosition?: number;
    startedAt?: string;
    completedAt?: string;
    estimatedCompleteMs?: number;
    extractionId?: string;
    result?: ExtractionApiResponse;
    error?: string;
    message?: string;
    failedAt?: string;
    retryable?: boolean;
    webhookUrl?: string | null;
}

export interface SessionDocumentSummary {
    id: string;
    fileName: string;
    documentType: string | null;
    applicableRole: string | null;
    holderName: string | null;
    confidence: ConfidenceLevel | null;
    isExpired: boolean;
    flagCount: number;
    criticalFlagCount: number;
    createdAt: string;
}

export interface SessionResponse {
    sessionId: string;
    documentCount: number;
    detectedRole: string | null;
    overallHealth: OverallHealth;
    documents: SessionDocumentSummary[];
    pendingJobs: string[];
}

export interface ValidationApiResponse {
    sessionId: string;
    holderProfile: HolderProfile;
    consistencyChecks: ConsistencyCheck[];
    missingDocuments: MissingDocument[];
    expiringDocuments: ExpiringDocument[];
    medicalFlags: MedicalFlag[];
    overallStatus: "APPROVED" | "CONDITIONAL" | "REJECTED";
    overallScore: number;
    summary: string;
    recommendations: string[];
    validatedAt: string;
}

// ─── Report Types ─────────────────────────────────────────────────────────────

export interface ReportDocument {
    extractionId: string;
    fileName: string;
    documentType: string | null;
    documentName: string | null;
    applicableRole: string | null;
    status: ExtractionStatus;
    confidence: ConfidenceLevel | null;
    holderName: string | null;
    isExpired: boolean;
    dateOfExpiry: string | null;
    daysUntilExpiry: number | null;
    flags: LLMFlag[];
    criticalFlags: LLMFlag[];
    createdAt: string;
}

export interface ComplianceReportStats {
    totalDocuments: number;
    complete: number;
    failed: number;
    pending: number;
    expired: number;
    expiringSoon: number; // within 90 days
}

export interface ComplianceReport {
    sessionId: string;
    generatedAt: string;
    overallStatus: "APPROVED" | "CONDITIONAL" | "REJECTED" | "PENDING";
    overallScore: number | null;
    hireRecommendation: "HIRE" | "NO_HIRE" | "CONDITIONAL_HIRE" | "PENDING";
    holderProfile: HolderProfile | null;
    summary: string;
    documents: ReportDocument[];
    consistencyChecks: ConsistencyCheck[];
    missingDocuments: MissingDocument[];
    expiringDocuments: ExpiringDocument[];
    medicalFlags: MedicalFlag[];
    recommendations: string[];
    stats: ComplianceReportStats;
    lastValidatedAt: string | null;
}

// ─── Health ───────────────────────────────────────────────────────────────────

export interface HealthResponse {
    status: "OK" | "DEGRADED" | "ERROR";
    version: string;
    uptime: number;
    dependencies: {
        database: "OK" | "ERROR";
        llmProvider: "OK" | "ERROR" | "UNCHECKED";
        queue: "OK" | "ERROR";
    };
    timestamp: string;
}

// ─── Service Params ───────────────────────────────────────────────────────────

export interface ExtractionParams {
    fileBuffer: Buffer;
    mimeType: SupportedMimeType;
    filename: string;
    sessionId?: string;
}

export interface ValidationDocInput {
    extractionId: string;
    payload: LLMExtractionPayload;
    filename: string;
}

export interface JobPayload {
    fileBuffer: Buffer;
    mimeType: SupportedMimeType;
    filename: string;
    sessionId: string;
    fileHash: string;
    extractionId: string;
    webhookUrl?: string | null;
}

// ─── LLM Service Results ──────────────────────────────────────────────────────

export interface LLMExtractionResult {
    parsed: LLMExtractionPayload | null;
    rawResponse: string;
    confidence: ConfidenceLevel | null;
    repaired: boolean;
    timedOut: boolean;
}

export interface LLMValidationResult {
    parsed: LLMValidationPayload | null;
    rawResponse: string;
}

// ─── HTTP Error Response ──────────────────────────────────────────────────────

export interface ErrorResponse {
    error: ErrorCode;
    message: string;
    extractionId?: string;
    retryAfterMs?: number | null;
    retryable?: boolean;
}
