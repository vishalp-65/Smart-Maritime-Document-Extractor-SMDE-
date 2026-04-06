import {
    Entity,
    PrimaryColumn,
    Column,
    CreateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from "typeorm";
import { Session } from "./Session";
import type { ErrorCode } from "../../types";

@Entity("validations")
@Index("idx_validations_session_created", ["sessionId", "createdAt"])
export class Validation {
    @PrimaryColumn({ type: "uuid" })
    id!: string;

    @Column({ name: "session_id", type: "uuid" })
    sessionId!: string;

    @Column({
        type: "enum",
        enum: ["COMPLETE", "FAILED"],
        default: "COMPLETE",
    })
    status!: "COMPLETE" | "FAILED";

    // Full LLM validation payload stored as JSONB
    @Column({ name: "result_json", type: "jsonb", nullable: true })
    resultJson!: object | null;

    @Column({ name: "overall_status", type: "varchar", length: 20, nullable: true })
    overallStatus!: "APPROVED" | "CONDITIONAL" | "REJECTED" | null;

    @Column({ name: "overall_score", type: "integer", nullable: true })
    overallScore!: number | null;

    @Column({ name: "summary", type: "text", nullable: true })
    summary!: string | null;

    @Column({ name: "raw_llm_response", type: "text", nullable: true })
    rawLlmResponse!: string | null;

    @Column({ name: "error_code", type: "varchar", length: 50, nullable: true })
    errorCode!: ErrorCode | null;

    @CreateDateColumn({ name: "created_at", type: "timestamptz" })
    createdAt!: Date;

    @ManyToOne(() => Session, (s) => s.validations)
    @JoinColumn({ name: "session_id" })
    session!: Session;
}
