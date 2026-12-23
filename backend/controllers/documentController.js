import mongoose from "mongoose";
import path from "path";
import Department from "../models/Department.js";
import SupportRequest from "../models/SupportRequest.js";
import User from "../models/User.js";
import { io } from "../server.js";
import {
  deletePrivateDocument,
  openPrivateDocumentStream,
  savePrivateDocument,
} from "../services/documentStorage.service.js";
import { precheckDocumentWithGemini } from "../services/geminiFlowBot.service.js";
import { sanitizeText, serializeSupportRequest } from "../utils/supportUtils.js";

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const populateRequest = (query) =>
  query
    .populate("student", "fullName email")
    .populate("department", "name description")
    .populate("resolvedBy", "fullName")
    .populate("responses.staff", "fullName");

const verifyRequestAccess = async (request, user) => {
  if (user.role === "admin") return true;
  if (user.role === "student") {
    return request.student.toString() === user.id;
  }
  if (user.role === "staff") {
    const staff = await User.findById(user.id).select("department");
    return Boolean(
      staff?.department &&
        request.department.toString() === staff.department.toString()
    );
  }
  return false;
};

/* ======================================================
   STUDENT: UPLOAD OR REPLACE DOCUMENT FOR A REQUEST
====================================================== */
export const uploadRequestDocument = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({ message: "Only the owning student can upload documents" });
    }

    const { requestId } = req.params;
    if (!isValidObjectId(requestId)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: "Please select a file to upload" });
    }

    const request = await SupportRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

    if (request.student.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized to upload documents to this request" });
    }

    if (request.status === "closed") {
      return res.status(400).json({ message: "Cannot upload documents to a closed request" });
    }

    const requirementId = sanitizeText(req.body?.requirementId || "", 64);
    let documentName = sanitizeText(req.body?.documentName || "", 120);
    let mandatory = false;
    let requiresVerification = true;
    let acceptedFormats = ["pdf", "jpg", "jpeg", "png"];
    let maxSizeMB = 5;

    // Validate against linked service requirement if available
    if (request.serviceId) {
      const dept = await Department.findById(request.department).select("services");
      const svc = dept?.services?.id(request.serviceId);
      if (svc && requirementId) {
        const matchedReq = (svc.documentRequirements || []).find(
          (r) => r._id.toString() === requirementId
        );
        if (matchedReq) {
          if (matchedReq.allowDigitalUpload === false) {
            return res.status(400).json({
              message: `Digital upload is not enabled for "${matchedReq.name}".`,
            });
          }
          documentName = matchedReq.name;
          mandatory = matchedReq.mandatory !== false;
          requiresVerification = matchedReq.requiresVerification !== false;
          if (Array.isArray(matchedReq.acceptedFormats) && matchedReq.acceptedFormats.length > 0) {
            acceptedFormats = matchedReq.acceptedFormats;
          }
          maxSizeMB = matchedReq.maxSizeMB || 5;
        }
      }
    }

    const ext = path.extname(req.file.originalname || "").replace(".", "").toLowerCase();
    if (!acceptedFormats.includes(ext)) {
      return res.status(400).json({
        message: `Unsupported file format ".${ext}". Accepted formats: ${acceptedFormats.join(", ").toUpperCase()}.`,
      });
    }

    const maxBytes = maxSizeMB * 1024 * 1024;
    if (req.file.size > maxBytes) {
      return res.status(400).json({
        message: `File exceeds the maximum allowed size of ${maxSizeMB} MB.`,
      });
    }

    if (!documentName) {
      documentName = sanitizeText(
        path.basename(req.file.originalname || "Supporting Document", path.extname(req.file.originalname || "")),
        120
      ) || "Supporting Document";
    }

    const safeOriginalName = sanitizeText(path.basename(req.file.originalname || "document"), 180);
    const storageKey = await savePrivateDocument(req.file.buffer, ext);

    if (!Array.isArray(request.submittedDocuments)) {
      request.submittedDocuments = [];
    }

    // Replace existing doc for the same requirementId (if not already verified)
    const existingIdx = requirementId
      ? request.submittedDocuments.findIndex((d) => d.requirementId === requirementId)
      : -1;

    const now = new Date();
    const docEntry = {
      requirementId,
      documentName,
      mandatory,
      requiresVerification,
      storageKey,
      originalName: safeOriginalName,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
      status: "pending",
      rejectionReason: "",
      verifiedBy: null,
      verifiedByName: "",
      verifiedAt: null,
      verificationHistory: [
        {
          status: "pending",
          reason: existingIdx >= 0 ? "Replacement document uploaded by student" : "Uploaded by student",
          actor: req.user.id,
          actorName: "Student",
          createdAt: now,
        },
      ],
      uploadedAt: now,
    };

    if (existingIdx >= 0) {
      const existingDoc = request.submittedDocuments[existingIdx];
      if (existingDoc.status === "verified") {
        await deletePrivateDocument(storageKey);
        return res.status(400).json({
          message: "This document has already been verified and cannot be replaced.",
        });
      }
      const oldKey = existingDoc.storageKey;
      const priorHistory = Array.isArray(existingDoc.verificationHistory)
        ? existingDoc.verificationHistory
        : [];
      docEntry.verificationHistory = [...priorHistory, ...docEntry.verificationHistory];
      request.submittedDocuments[existingIdx] = docEntry;
      await deletePrivateDocument(oldKey);
    } else {
      request.submittedDocuments.push(docEntry);
    }

    request.lastActivityAt = now;
    await request.save();

    const populated = await populateRequest(SupportRequest.findById(request._id));
    const serialized = serializeSupportRequest(populated);

    io.to(`support_dept_${request.department}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      updatedAt: serialized.lastActivityAt,
    });

    res.status(201).json({
      message: `Document "${documentName}" uploaded successfully`,
      request: serialized,
    });
  } catch (error) {
    console.error("Upload document error:", error.message);
    res.status(500).json({ message: "Unable to upload document" });
  }
};

/* ======================================================
   STUDENT: REMOVE UPLOADED DOCUMENT (IF NOT VERIFIED)
====================================================== */
export const deleteRequestDocument = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({ message: "Students only" });
    }

    const { requestId, documentId } = req.params;
    if (!isValidObjectId(requestId) || !isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid request or document ID" });
    }

    const request = await SupportRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Service request not found" });

    if (request.student.toString() !== req.user.id) {
      return res.status(403).json({ message: "Not authorized" });
    }
    if (request.status === "closed") {
      return res.status(400).json({ message: "Cannot modify a closed request" });
    }

    const doc = request.submittedDocuments.id(documentId);
    if (!doc) return res.status(404).json({ message: "Document not found" });
    if (doc.status === "verified") {
      return res.status(400).json({ message: "Verified documents cannot be removed" });
    }

    const oldKey = doc.storageKey;
    doc.deleteOne();
    request.lastActivityAt = new Date();
    await request.save();
    await deletePrivateDocument(oldKey);

    const populated = await populateRequest(SupportRequest.findById(request._id));
    res.json({
      message: "Document removed",
      request: serializeSupportRequest(populated),
    });
  } catch (error) {
    console.error("Delete document error:", error.message);
    res.status(500).json({ message: "Unable to remove document" });
  }
};

/* ======================================================
   AUTH STREAM: DOWNLOAD / PREVIEW PRIVATE DOCUMENT
====================================================== */
export const getRequestDocumentFile = async (req, res) => {
  try {
    const { requestId, documentId } = req.params;
    if (!isValidObjectId(requestId) || !isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid request or document ID" });
    }

    const request = await SupportRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Service request not found" });

    const allowed = await verifyRequestAccess(request, req.user);
    if (!allowed) {
      return res.status(403).json({ message: "Not authorized to access this document" });
    }

    const doc = request.submittedDocuments.id(documentId);
    if (!doc) return res.status(404).json({ message: "Document not found" });

    const stream = openPrivateDocumentStream(doc.storageKey);
    if (!stream) {
      return res.status(404).json({ message: "Document file is no longer available in storage" });
    }

    const safeFilename = (doc.originalName || "document").replace(/["\r\n]/g, "");
    res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Disposition", `inline; filename="${safeFilename}"`);
    stream.pipe(res);
  } catch (error) {
    console.error("Retrieve document error:", error.message);
    res.status(500).json({ message: "Unable to retrieve document" });
  }
};

/* ======================================================
   STAFF / ADMIN: VERIFY OR REJECT DOCUMENT
====================================================== */
export const verifyRequestDocument = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Only authorized staff or admins can verify documents" });
    }

    const { requestId, documentId } = req.params;
    if (!isValidObjectId(requestId) || !isValidObjectId(documentId)) {
      return res.status(400).json({ message: "Invalid request or document ID" });
    }

    const { status, rejectionReason } = req.body || {};
    if (!["verified", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Verification status must be 'verified' or 'rejected'" });
    }

    const cleanReason = sanitizeText(rejectionReason || "", 500);
    if (status === "rejected" && cleanReason.length < 3) {
      return res.status(400).json({ message: "Please provide a clear rejection reason" });
    }

    const request = await SupportRequest.findById(requestId);
    if (!request) return res.status(404).json({ message: "Service request not found" });

    const allowed = await verifyRequestAccess(request, req.user);
    if (!allowed) {
      return res.status(403).json({ message: "Not authorized for this department's documents" });
    }

    const doc = request.submittedDocuments.id(documentId);
    if (!doc) return res.status(404).json({ message: "Document not found" });

    const actor = await User.findById(req.user.id).select("fullName");
    const actorName = actor?.fullName || (req.user.role === "admin" ? "Administrator" : "Department Staff");
    const now = new Date();

    // Update document verification status ONLY — main SupportRequest.status stays unchanged
    doc.status = status;
    doc.rejectionReason = status === "rejected" ? cleanReason : "";
    doc.verifiedBy = req.user.id;
    doc.verifiedByName = actorName;
    doc.verifiedAt = now;
    if (!Array.isArray(doc.verificationHistory)) doc.verificationHistory = [];
    doc.verificationHistory.push({
      status,
      reason: status === "rejected" ? cleanReason : "Document verified by staff",
      actor: req.user.id,
      actorName,
      createdAt: now,
    });

    request.lastActivityAt = now;
    await request.save();

    const populated = await populateRequest(SupportRequest.findById(request._id));
    const serialized = serializeSupportRequest(populated);

    io.to(`user_${request.student}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      updatedAt: serialized.lastActivityAt,
    });
    io.to(`support_dept_${request.department}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      updatedAt: serialized.lastActivityAt,
    });

    res.json({
      message: `Document marked as ${status}`,
      request: serialized,
    });
  } catch (error) {
    console.error("Verify document error:", error.message);
    res.status(500).json({ message: "Unable to verify document" });
  }
};

/* ======================================================
   STUDENT / AUTH: AI DOCUMENT PRE-CHECK (GEMINI VISION)
====================================================== */
export const precheckStudentDocument = async (req, res) => {
  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({ message: "Please select a document image or PDF to scan." });
    }

    const expectedDocName = sanitizeText(req.body?.expectedDocName || "Required Document", 120);
    const serviceName = sanitizeText(req.body?.serviceName || "Campus Service", 120);

    const result = await precheckDocumentWithGemini({
      buffer: req.file.buffer,
      mimeType: req.file.mimetype,
      expectedDocName,
      serviceName,
    });

    res.json(result);
  } catch (error) {
    console.error("Pre-check document error:", error.message);
    res.status(500).json({ message: "Unable to pre-check document right now" });
  }
};
