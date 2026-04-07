import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    OneToOne,
    Index,
} from "typeorm";
import { Session } from "./Session";
import { Job } from "./Job";
import type { ExtractionStatus, SupportedMimeType, ErrorCode } from "../../types";

@Entity("extractions")
@Index("idx_extractions_session_hash", ["sessionId", "fileHash"])
@Index("idx_extractions_session_status", ["sessionId", "status"])
@Index("idx_extractions_session_type", ["sessionId", "documentType"])
export class Extraction {
    @PrimaryColumn({ type: "uuid" })
    id!: string;

    @Column({ name: "file_data", type: "bytea", nullable: true, select: false })
    fileData!: Buffer | null;

    @Column({ name: "session_id", type: "uuid" })
    sessionId!: string;

    @Column({ name: "job_id", nullable: true, type: "uuid" })
    jobId!: string | null;

    @Column({ name: "file_hash", type: "varchar", length: 64 })
    fileHash!: string;

    @Column({ type: "varchar" })
    filename!: string;

    @Column({ name: "mime_type", type: "varchar", length: 50 })
    mimeType!: SupportedMimeType;

    @Column({
        type: "enum",
        enum: ["QUEUED", "PROCESSING", "COMPLETE", "FAILED"],
        default: "QUEUED",
    })
    status!: ExtractionStatus;

    // ── Structured extraction fields (split into typed columns) ──────────────

    @Column({ name: "document_type", nullable: true, type: "varchar", length: 50 })
    documentType!: string | null;

    @Column({ name: "document_name", nullable: true, type: "varchar" })
    documentName!: string | null;

    @Column({ name: "category", nullable: true, type: "varchar", length: 50 })
    category!: string | null;

    @Column({ name: "applicable_role", nullable: true, type: "varchar", length: 20 })
    applicableRole!: string | null;

    @Column({ name: "holder_name", nullable: true, type: "varchar" })
    holderName!: string | null;

    @Column({ name: "date_of_birth", nullable: true, type: "varchar", length: 20 })
    dateOfBirth!: string | null;

    @Column({ name: "sirb_number", nullable: true, type: "varchar", length: 50 })
    sirbNumber!: string | null;

    @Column({ name: "passport_number", nullable: true, type: "varchar", length: 50 })
    passportNumber!: string | null;

    @Column({ name: "issuing_authority", nullable: true, type: "varchar" })
    issuingAuthority!: string | null;

    @Column({ name: "regulation_reference", nullable: true, type: "varchar", length: 100 })
    regulationReference!: string | null;

    @Column({ name: "imo_model_course", nullable: true, type: "varchar", length: 50 })
    imoModelCourse!: string | null;

    @Column({ name: "date_of_issue", nullable: true, type: "varchar", length: 20 })
    dateOfIssue!: string | null;

    @Column({ name: "date_of_expiry", nullable: true, type: "varchar", length: 50 })
    dateOfExpiry!: string | null;

    @Column({ name: "is_expired", type: "boolean", default: false })
    isExpired!: boolean;

    @Column({ name: "days_until_expiry", nullable: true, type: "integer" })
    daysUntilExpiry!: number | null;

    @Column({ name: "revalidation_required", nullable: true, type: "boolean" })
    revalidationRequired!: boolean | null;

    @Column({ name: "fitness_result", nullable: true, type: "varchar", length: 20 })
    fitnessResult!: string | null;

    @Column({ name: "drug_test_result", nullable: true, type: "varchar", length: 20 })
    drugTestResult!: string | null;

    @Column({ name: "medical_restrictions", nullable: true, type: "text" })
    medicalRestrictions!: string | null;

    @Column({ name: "medical_notes", nullable: true, type: "text" })
    medicalNotes!: string | null;

    // ── JSONB columns for arrays ──────────────────────────────────────────────

    @Column({ name: "fields_json", nullable: true, type: "jsonb" })
    fieldsJson!: object[] | null;

    @Column({ name: "flags_json", nullable: true, type: "jsonb" })
    flagsJson!: object[] | null;

    @Column({ name: "compliance_json", nullable: true, type: "jsonb" })
    complianceJson!: object | null;

    @Column({ name: "limitations", nullable: true, type: "text" })
    limitations!: string | null;

    @Column({ name: "detection_reason", nullable: true, type: "text" })
    detectionReason!: string | null;

    @Column({ name: "is_required", nullable: true, type: "boolean" })
    isRequired!: boolean | null;

    @Column({ name: "holder_nationality", nullable: true, type: "varchar", length: 100 })
    holderNationality!: string | null;

    @Column({ name: "holder_rank", nullable: true, type: "varchar", length: 100 })
    holderRank!: string | null;

    @Column({ name: "holder_photo", nullable: true, type: "varchar", length: 10 })
    holderPhoto!: string | null;

    // ── Confidence, repair, status ────────────────────────────────────────────

    @Column({
        type: "enum",
        enum: ["HIGH", "MEDIUM", "LOW"],
        nullable: true,
    })
    confidence!: "HIGH" | "MEDIUM" | "LOW" | null;

    @Column({ type: "boolean", default: false })
    repaired!: boolean;

    @Column({
        name: "error_code",
        nullable: true,
        type: "varchar",
        length: 50,
    })
    errorCode!: ErrorCode | null;

    @Column({ name: "error_message", nullable: true, type: "text" })
    errorMessage!: string | null;

    @Column({ name: "summary", nullable: true, type: "text" })
    summary!: string | null;

    @Column({ name: "raw_llm_response", nullable: true, type: "text" })
    rawLlmResponse!: string | null;

    @Column({ name: "processing_time_ms", nullable: true, type: "integer" })
    processingTimeMs!: number | null;

    @CreateDateColumn({ name: "created_at", type: "timestamptz" })
    createdAt!: Date;

    @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date;

    // ── Relations ─────────────────────────────────────────────────────────────

    @ManyToOne(() => Session, (s) => s.extractions)
    @JoinColumn({ name: "session_id" })
    session!: Session;

    @OneToOne(() => Job, (j) => j.extraction)
    job!: Job;
}
