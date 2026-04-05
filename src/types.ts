// ─── Primitive / Enum Types ───────────────────────────────────────────────────

export type ErrorCode =
    | "UNSUPPORTED_FORMAT"
    | "INSUFFICIENT_DOCUMENTS"
    | "FILE_TOO_LARGE"
    | "SESSION_NOT_FOUND"
    | "JOB_NOT_FOUND"
    | "LLM_JSON_PARSE_FAIL"
    | "RATE_LIMITED"
    | "INTERNAL_ERROR";

export type ExtractionStatus = "QUEUED" | "PROCESSING" | "COMPLETE" | "FAILED";

export type JobStatus = "QUEUED" | "PROCESSING" | "COMPLETE" | "FAILED";

export type SupportedMimeType = "image/jpeg" | "image/png" | "application/pdf";

// ─── Database Models ──────────────────────────────────────────────────────────

export interface Session {
    id: string;
    created_at: Date;
    updated_at: Date;
}

export interface Extraction {
    id: string;
    session_id: string;
    job_id: string | null;
    file_hash: string;
    filename: string;
    mime_type: SupportedMimeType;
    status: ExtractionStatus;
    fields: DocumentFields | null;
    raw_llm_response: string | null;
    confidence: "HIGH" | "LOW" | null;
    repaired: boolean;
    error_code: ErrorCode | null;
    error_message: string | null;
    processing_time_ms: number | null;
    created_at: Date;
    updated_at: Date;
}

export interface Job {
    id: string;
    extraction_id: string;
    status: JobStatus;
    retryable: boolean;
    queued_at: Date;
    started_at: Date | null;
    completed_at: Date | null;
    error_code: ErrorCode | null;
    error_message: string | null;
}

export interface Validation {
    id: string;
    session_id: string;
    status: "COMPLETE" | "FAILED";
    result: ValidationFields | null;
    raw_llm_response: string | null;
    error_code: ErrorCode | null;
    created_at: Date;
}

// ─── LLM Payload Structures ───────────────────────────────────────────────────

export interface DocumentFields {
    document_type: string;
    document_number: string | null;
    issuing_authority: string | null;
    issue_date: string | null;
    expiry_date: string | null;
    holder_name: string | null;
    holder_dob: string | null;
    rank_or_capacity: string | null;
    flag_state: string | null;
    endorsements: string[];
    confidence: "HIGH" | "LOW";
    notes: string | null;
}

export interface ComplianceCheck {
    rule: string;
    status: "PASS" | "FAIL" | "WARN";
    document_ref: string | null;
    detail: string;
}

export interface Discrepancy {
    field: string;
    documents: string[];
    values: string[];
}

export interface ValidationFields {
    overall_compliant: boolean;
    hire_recommendation: "HIRE" | "NO_HIRE" | "CONDITIONAL_HIRE";
    checks: ComplianceCheck[];
    expired_documents: string[];
    missing_documents: string[];
    discrepancies: Discrepancy[];
    summary: string;
}

// ─── Report Types ─────────────────────────────────────────────────────────────

export interface ReportDocument {
    extraction_id: string;
    filename: string;
    document_type: string | null;
    status: ExtractionStatus;
    confidence: "HIGH" | "LOW" | null;
    expiry_date: string | null;
    is_expired: boolean;
}

export interface ComplianceReport {
    session_id: string;
    generated_at: string;
    hire_recommendation: "HIRE" | "NO_HIRE" | "CONDITIONAL_HIRE" | "PENDING";
    summary: string;
    documents: ReportDocument[];
    compliance_checks: ComplianceCheck[];
    discrepancies: Discrepancy[];
    expired_documents: string[];
    missing_documents: string[];
    processing_stats: {
        total_documents: number;
        complete: number;
        failed: number;
        pending: number;
    };
}

// ─── LLM Service Types ────────────────────────────────────────────────────────

export interface LLMExtractionResult {
    parsed: DocumentFields | null;
    rawResponse: string;
    confidence: "HIGH" | "LOW" | null;
    repaired: boolean;
    timedOut: boolean;
}

export interface LLMValidationResult {
    parsed: ValidationFields | null;
    rawResponse: string;
}

// ─── Service Params ───────────────────────────────────────────────────────────

export interface ExtractionParams {
    fileBuffer: Buffer;
    mimeType: SupportedMimeType;
    filename: string;
    sessionId?: string;
}

export interface ExtractedDocument {
    extraction_id: string;
    fields: DocumentFields;
}

export interface ValidationParams {
    documents: ExtractedDocument[];
    sessionId: string;
}

export interface JobPayload {
    fileBuffer: Buffer;
    mimeType: SupportedMimeType;
    filename: string;
    sessionId: string;
    fileHash: string;
    extractionId: string;
}

// ─── HTTP Error Response ──────────────────────────────────────────────────────

export interface ErrorResponse {
    error: ErrorCode;
    message: string;
    retryable?: boolean;
}
