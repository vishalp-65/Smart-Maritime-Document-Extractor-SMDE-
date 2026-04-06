import { createHash } from "crypto";
import { findExtractionByHash } from "../db/repositories/extractions";
import type { Extraction } from "../db/entities/Extraction";

export function computeHash(buffer: Buffer): string {
    return createHash("sha256").update(buffer).digest("hex");
}

export async function findDuplicate(
    sessionId: string,
    fileHash: string,
): Promise<Extraction | null> {
    return findExtractionByHash(sessionId, fileHash);
}
