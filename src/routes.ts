import { Router } from "express";
import multer from "multer";
import { config } from "./config";
import { rateLimiter } from "./middleware/rateLimiter";
import { handleExtract } from "./controllers/extract";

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

export default router;
