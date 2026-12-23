import multer from "multer";
import path from "path";

export const ALLOWED_DOC_MIME_MAP = {
  "application/pdf": ["pdf"],
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
};

const fileFilter = (req, file, cb) => {
  const allowedExts = ALLOWED_DOC_MIME_MAP[file.mimetype];
  const ext = path.extname(file.originalname || "").replace(".", "").toLowerCase();
  if (!allowedExts || !allowedExts.includes(ext)) {
    return cb(new Error("Unsupported file type. Only PDF, JPG, JPEG, and PNG files are allowed."), false);
  }
  cb(null, true);
};

const uploadDocument = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // Hard server cap: 10 MB (per-requirement limit checked in controller)
    files: 1,
  },
});

export default uploadDocument;
