import type { Request, Response, NextFunction } from "express";
import type { ErrorCode, ErrorResponse } from "../types";

const STATUS_MAP: Record<ErrorCode, number> = {
  UNSUPPORTED_FORMAT: 400,
  INSUFFICIENT_DOCUMENTS: 400,
  FILE_TOO_LARGE: 413,
  SESSION_NOT_FOUND: 404,
  JOB_NOT_FOUND: 404,
  LLM_JSON_PARSE_FAIL: 422,
  RATE_LIMITED: 429,
  VALIDATION_ERROR: 400,
  INTERNAL_ERROR: 500,
  JOB_NOT_RETRYABLE: 400,
};

const KNOWN_CODES = new Set<string>(Object.keys(STATUS_MAP));

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // If the error carries a known ErrorCode, use it
  if (
    err !== null &&
    typeof err === "object" &&
    "error" in err &&
    typeof (err as { error: unknown }).error === "string" &&
    KNOWN_CODES.has((err as { error: string }).error)
  ) {
    const typed = err as {
      error: ErrorCode;
      message?: string;
      retryable?: boolean;
    };
    const status = STATUS_MAP[typed.error];
    const body: ErrorResponse = {
      error: typed.error,
      message: typed.message ?? typed.error,
      ...(typed.retryable !== undefined ? { retryable: typed.retryable } : {}),
    };
    res.status(status).json(body);
    return;
  }

  // Handle special cases (e.g. Multer error for unexpected field name)
  if (
    err !== null &&
    typeof err === "object" &&
    ("code" in err || "name" in err)
  ) {
    const errorComp = err as any;

    // Multer errors for field mismatch or size
    if (
      errorComp.name === "MulterError" ||
      errorComp.code === "LIMIT_UNEXPECTED_FIELD"
    ) {
      res.status(400).json({
        error: "UNSUPPORTED_FORMAT",
        message:
          errorComp.code === "LIMIT_UNEXPECTED_FIELD"
            ? `Unexpected field name. Use 'document' for the file attachment.`
            : errorComp.message,
        retryAfterMs: null,
      });
      return;
    }
  }

  // Default: INTERNAL_ERROR 500 — never expose internal details
  console.error("[INTERNAL_ERROR]", err);
  const body: ErrorResponse = {
    error: "INTERNAL_ERROR",
    message: "An unexpected error occurred.",
  };
  res.status(500).json(body);
}
