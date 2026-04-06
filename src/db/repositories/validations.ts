import { AppDataSource } from "../dataSource";
import { Validation } from "../entities/Validation";
import type { ErrorCode, LLMValidationPayload } from "../../types";

const repo = () => AppDataSource.getRepository(Validation);

export async function insertValidationSuccess(data: {
    id: string;
    sessionId: string;
    payload: LLMValidationPayload;
    rawLlmResponse: string;
}): Promise<Validation> {
    const entity = repo().create({
        id: data.id,
        sessionId: data.sessionId,
        status: "COMPLETE",
        resultJson: data.payload as unknown as object,
        overallStatus: data.payload.overallStatus,
        overallScore: data.payload.overallScore,
        summary: data.payload.summary,
        rawLlmResponse: data.rawLlmResponse,
    });
    return repo().save(entity);
}

export async function insertValidationFailure(data: {
    id: string;
    sessionId: string;
    errorCode: ErrorCode;
    rawLlmResponse: string;
}): Promise<Validation> {
    const entity = repo().create({
        id: data.id,
        sessionId: data.sessionId,
        status: "FAILED",
        errorCode: data.errorCode,
        rawLlmResponse: data.rawLlmResponse,
    });
    return repo().save(entity);
}

export async function findLatestValidation(
    sessionId: string,
): Promise<Validation | null> {
    return repo().findOne({
        where: { sessionId },
        order: { createdAt: "DESC" },
    });
}
