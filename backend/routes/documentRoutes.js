import express from "express";
import multer from "multer";
import { protect } from "../middleware/authMiddleware.js";
import uploadDocument from "../middleware/uploadDocument.js";
import {
  deleteRequestDocument,
  getRequestDocumentFile,
  precheckStudentDocument,
  uploadRequestDocument,
  verifyRequestDocument,
} from "../controllers/documentController.js";

const router = express.Router();

const PRECHECK_ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const precheckUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (PRECHECK_ALLOWED_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, PNG, WEBP, or PDF files are supported for AI Pre-Check."));
    }
  },
});

const handlePrecheckUpload = (req, res, next) => {
  precheckUpload.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "File rejected for pre-check" });
    }
    next();
  });
};

const handleUpload = (req, res, next) => {
  uploadDocument.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "File upload rejected" });
    }
    next();
  });
};

router.post("/precheck", protect, handlePrecheckUpload, precheckStudentDocument);
router.post("/requests/:requestId", protect, handleUpload, uploadRequestDocument);
router.delete("/requests/:requestId/:documentId", protect, deleteRequestDocument);
router.get("/requests/:requestId/:documentId/file", protect, getRequestDocumentFile);
router.patch("/requests/:requestId/:documentId/verify", protect, verifyRequestDocument);

export default router;
