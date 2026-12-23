import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Private Document Storage Abstraction
 * ------------------------------------
 * Stores sensitive student documents OUTSIDE public `/uploads`.
 * Files are never served via express.static; retrieval happens strictly
 * through authenticated/authorized streaming endpoints.
 *
 * Deployment Note:
 * On ephemeral platforms (e.g., Render free/standard disks), local disk storage
 * does not persist across redeploys. This module isolates all I/O so an external
 * object store (S3 / GCS / Cloudflare R2) can be plugged in via env configuration
 * without modifying controllers or routes.
 */
const PRIVATE_DOCS_DIR = path.resolve(__dirname, "../private_storage/documents");

const ensureStorageDir = () => {
  if (!fs.existsSync(PRIVATE_DOCS_DIR)) {
    fs.mkdirSync(PRIVATE_DOCS_DIR, { recursive: true });
  }
};

const safeResolveKey = (storageKey) => {
  const baseName = path.basename(String(storageKey || ""));
  if (!baseName || baseName !== storageKey || baseName.includes("..")) {
    throw new Error("Invalid storage key");
  }
  const fullPath = path.resolve(PRIVATE_DOCS_DIR, baseName);
  if (!fullPath.startsWith(PRIVATE_DOCS_DIR)) {
    throw new Error("Path traversal blocked");
  }
  return fullPath;
};

export const savePrivateDocument = async (buffer, ext) => {
  ensureStorageDir();
  const safeExt = String(ext || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  const storageKey = `${crypto.randomUUID()}.${safeExt}`;
  const fullPath = safeResolveKey(storageKey);
  await fs.promises.writeFile(fullPath, buffer);
  return storageKey;
};

export const openPrivateDocumentStream = (storageKey) => {
  const fullPath = safeResolveKey(storageKey);
  if (!fs.existsSync(fullPath)) {
    return null;
  }
  return fs.createReadStream(fullPath);
};

export const deletePrivateDocument = async (storageKey) => {
  try {
    const fullPath = safeResolveKey(storageKey);
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  } catch {
    // Ignore cleanup errors for missing files
  }
};
