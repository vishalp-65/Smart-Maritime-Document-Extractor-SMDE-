import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    OneToOne,
    JoinColumn,
    Index,
} from "typeorm";
import { Session } from "./Session";
import { Extraction } from "./Extraction";
import type { JobStatus, ErrorCode } from "../../types";

@Entity("jobs")
@Index("idx_jobs_status", ["status"])
@Index("idx_jobs_queued_at", ["queuedAt"])
export class Job {
    @PrimaryColumn({ type: "uuid" })
    id!: string;

    @Column({ name: "extraction_id", type: "uuid" })
    extractionId!: string;

    @Column({ name: "session_id", type: "uuid" })
    sessionId!: string;

    @Column({ name: "webhook_url", type: "text", nullable: true })
    webhookUrl!: string | null;

    @Column({
        type: "enum",
        enum: ["QUEUED", "PROCESSING", "COMPLETE", "FAILED"],
        default: "QUEUED",
    })
    status!: JobStatus;

    @Column({ type: "boolean", default: false })
    retryable!: boolean;

    @Column({ name: "queued_at", type: "timestamptz" })
    queuedAt!: Date;

    @Column({ name: "started_at", type: "timestamptz", nullable: true })
    startedAt!: Date | null;

    @Column({ name: "completed_at", type: "timestamptz", nullable: true })
    completedAt!: Date | null;

    @Column({ name: "error_code", type: "varchar", length: 50, nullable: true })
    errorCode!: ErrorCode | null;

    @Column({ name: "error_message", type: "text", nullable: true })
    errorMessage!: string | null;

    @CreateDateColumn({ name: "created_at", type: "timestamptz" })
    createdAt!: Date;

    @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date;

    @ManyToOne(() => Session)
    @JoinColumn({ name: "session_id" })
    session!: Session;

    @OneToOne(() => Extraction, (e) => e.job)
    @JoinColumn({ name: "extraction_id" })
    extraction!: Extraction;
}
