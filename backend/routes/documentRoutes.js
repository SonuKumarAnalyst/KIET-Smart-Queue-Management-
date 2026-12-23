import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import uploadDocument from "../middleware/uploadDocument.js";
import {
  deleteRequestDocument,
  getRequestDocumentFile,
  uploadRequestDocument,
  verifyRequestDocument,
} from "../controllers/documentController.js";

const router = express.Router();

const handleUpload = (req, res, next) => {
  uploadDocument.single("file")(req, res, (err) => {
    if (err) {
      return res.status(400).json({ message: err.message || "File upload rejected" });
    }
    next();
  });
};

router.post("/requests/:requestId", protect, handleUpload, uploadRequestDocument);
router.delete("/requests/:requestId/:documentId", protect, deleteRequestDocument);
router.get("/requests/:requestId/:documentId/file", protect, getRequestDocumentFile);
router.patch("/requests/:requestId/:documentId/verify", protect, verifyRequestDocument);

export default router;
