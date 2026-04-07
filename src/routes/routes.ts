import { Router } from "express";
import multer from "multer";
import { config } from "../config";
import { rateLimiter } from "../middleware/rateLimiter";
import { handleExtract } from "../controllers/extract";
import { getJob, retryJob } from "../controllers/jobs";
import { getSession } from "../controllers/sessions";
import { validateSession } from "../controllers/validation";
import { getReport } from "../controllers/report";
import { getHealth } from "../controllers/health";
import { validate } from "../middleware/validate";
import {
    extractSchema,
    jobParamsSchema,
    jobRetrySchema,
    sessionParamsSchema,
} from "../schemas/validation";

// Store file in memory — max size enforced here as a first gate;
// the controller also validates it for a clear error message.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_FILE_SIZE_BYTES },
});

const router = Router();

// POST /api/extract – rate limited, multipart field is 'document' per spec
router.post(
    "/api/extract",
    rateLimiter,
    upload.single("document"),
    validate(extractSchema),
    handleExtract,
);

router.get("/api/jobs/:jobId", validate(jobParamsSchema), getJob);
router.post(
    "/api/jobs/:jobId/retry",
    validate(jobRetrySchema),
    retryJob,
);

router.get("/api/sessions/:sessionId", validate(sessionParamsSchema), getSession);
router.post(
    "/api/sessions/:sessionId/validate",
    rateLimiter,
    validate(sessionParamsSchema),
    validateSession,
);
router.get(
    "/api/sessions/:sessionId/report",
    validate(sessionParamsSchema),
    getReport,
);
router.get("/api/health", getHealth);

export default router;
