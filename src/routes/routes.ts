import { Router } from "express";
import multer from "multer";
import { config } from "../config";
import { rateLimiter } from "../middleware/rateLimiter";
import { handleExtract } from "../controllers/extract";
import { getJob } from "../controllers/jobs";
import { getSession } from "../controllers/sessions";
import { validateSession } from "../controllers/validation";
import { getReport } from "../controllers/report";
import { getHealth } from "../controllers/health";

// Store file in memory — max size enforced here as a first gate;
// the controller also validates it for a clear error message.
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.MAX_FILE_SIZE_BYTES },
});

const router = Router();

// POST /api/extract — rate limited, multipart field is 'document' per spec
router.post(
    "/api/extract",
    rateLimiter,
    upload.single("document"),
    handleExtract,
);

router.get("/api/jobs/:jobId", getJob);
router.get("/api/sessions/:sessionId", getSession);
router.post("/api/sessions/:sessionId/validate", validateSession);
router.get("/api/sessions/:sessionId/report", getReport);
router.get("/api/health", getHealth);

export default router;
