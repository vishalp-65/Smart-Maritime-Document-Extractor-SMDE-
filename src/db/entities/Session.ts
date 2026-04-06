import {
    Entity,
    PrimaryColumn,
    CreateDateColumn,
    UpdateDateColumn,
    OneToMany,
} from "typeorm";
import { Extraction } from "./Extraction";
import { Validation } from "./Validation";

@Entity("sessions")
export class Session {
    @PrimaryColumn({ type: "uuid" })
    id!: string;

    @CreateDateColumn({ name: "created_at", type: "timestamptz" })
    createdAt!: Date;

    @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
    updatedAt!: Date;

    @OneToMany(() => Extraction, (e) => e.session)
    extractions!: Extraction[];

    @OneToMany(() => Validation, (v) => v.session)
    validations!: Validation[];
}
