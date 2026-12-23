import Counter from "../models/Counter.js";

export const ALLOWED_CATEGORIES = [
  "term-registration",
  "college-email",
  "erp",
  "documents",
  "other",
];

export const ALLOWED_STATUSES = [
  "open",
  "in-progress",
  "resolved",
  "visit-required",
  "closed",
];

/**
 * Valid status transition matrix.
 * Same-status transitions are allowed on non-closed requests when adding a remark.
 * `closed` is terminal and cannot transition to another status.
 */
export const VALID_STATUS_TRANSITIONS = {
  open: ["open", "in-progress", "resolved", "visit-required", "closed"],
  "in-progress": ["in-progress", "resolved", "visit-required", "closed"],
  "visit-required": ["in-progress", "resolved", "visit-required", "closed"],
  resolved: ["in-progress", "resolved", "closed"],
  closed: [],
};

export const isValidStatusTransition = (fromStatus, toStatus) => {
  if (!ALLOWED_STATUSES.includes(fromStatus) || !ALLOWED_STATUSES.includes(toStatus)) {
    return false;
  }
  return VALID_STATUS_TRANSITIONS[fromStatus].includes(toStatus);
};

export const sanitizeText = (value, maxLength) => {
  if (typeof value !== "string") return "";
  // Strip control characters except newlines/tabs, collapse excessive whitespace edges
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  return maxLength ? cleaned.slice(0, maxLength) : cleaned;
};

export const validateCreateRequestInput = ({ departmentId, category, subject, description }) => {
  const errors = [];
  if (!departmentId || typeof departmentId !== "string") {
    errors.push("Department is required.");
  }

  const cleanSubject = sanitizeText(subject, 120);
  if (cleanSubject.length < 3) {
    errors.push("Subject must be at least 3 characters.");
  }

  const cleanDescription = sanitizeText(description, 2000);
  if (cleanDescription.length < 10) {
    errors.push("Description must be at least 10 characters.");
  }

  const resolvedCategory = category || "other";
  if (!ALLOWED_CATEGORIES.includes(resolvedCategory)) {
    errors.push("Invalid request category.");
  }

  return {
    valid: errors.length === 0,
    errors,
    data: {
      departmentId,
      category: resolvedCategory,
      subject: cleanSubject,
      description: cleanDescription,
    },
  };
};

/**
 * Atomically generates a unique, human-readable CampusFlow reference ID:
 * Format: CF-YYYY-NNNNNN (e.g., CF-2026-000001)
 */
export const generateRequestReferenceId = async (year = new Date().getFullYear()) => {
  const counterKey = `support_request_${year}`;
  const counter = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `CF-${year}-${String(counter.seq).padStart(6, "0")}`;
};

const SLA_TARGET_HOURS = {
  erp: 24,
  "college-email": 24,
  "term-registration": 36,
  documents: 48,
  other: 48,
};

export const computeRequestSla = (obj) => {
  const targetHours = SLA_TARGET_HOURS[obj.category] || 48;
  const createdMs = obj.createdAt ? new Date(obj.createdAt).getTime() : Date.now();
  const dueMs = createdMs + targetHours * 60 * 60 * 1000;
  const isFinal = obj.status === "resolved" || obj.status === "closed";

  if (isFinal) {
    const resolvedMs = new Date(
      obj.respondedAt || obj.lastActivityAt || obj.updatedAt || Date.now()
    ).getTime();
    const met = resolvedMs <= dueMs;
    return {
      targetHours,
      dueAt: new Date(dueMs).toISOString(),
      remainingMinutes: 0,
      state: met ? "met" : "breached",
      label: met ? "SLA Met" : "Resolved Late",
    };
  }

  const remainingMinutes = Math.round((dueMs - Date.now()) / 60000);
  if (remainingMinutes <= 0) {
    const overdueHrs = Math.max(1, Math.round(Math.abs(remainingMinutes) / 60));
    return {
      targetHours,
      dueAt: new Date(dueMs).toISOString(),
      remainingMinutes,
      state: "breached",
      label: `Overdue ${overdueHrs}h`,
    };
  }

  const remainingHours = Math.ceil(remainingMinutes / 60);
  const atRisk = remainingMinutes <= Math.round(targetHours * 60 * 0.25);
  return {
    targetHours,
    dueAt: new Date(dueMs).toISOString(),
    remainingMinutes,
    state: atRisk ? "at-risk" : "on-track",
    label: atRisk ? `At Risk · ${remainingHours}h left` : `${remainingHours}h left`,
  };
};

/**
 * Normalizes a SupportRequest document (including legacy records created before Phase 2)
 * so the frontend always receives referenceId, responses[], activityHistory[], and lastActivityAt.
 */
export const serializeSupportRequest = (doc) => {
  const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };

  const fallbackRef = `CF-LEGACY-${String(obj._id).slice(-6).toUpperCase()}`;
  const referenceId = obj.referenceId || fallbackRef;

  let responses = Array.isArray(obj.responses) ? obj.responses : [];
  if (responses.length === 0 && obj.staffResponse && obj.staffResponse.trim()) {
    responses = [
      {
        _id: `legacy-resp-${obj._id}`,
        staff: obj.resolvedBy?._id || obj.resolvedBy || null,
        staffName: obj.resolvedBy?.fullName || "Department Staff",
        message: obj.staffResponse,
        statusAtResponse: obj.status,
        createdAt: obj.respondedAt || obj.updatedAt || obj.createdAt,
      },
    ];
  }

  let activityHistory = Array.isArray(obj.activityHistory) ? obj.activityHistory : [];
  if (activityHistory.length === 0) {
    activityHistory = [
      {
        _id: `legacy-created-${obj._id}`,
        type: "created",
        actor: obj.student?._id || obj.student || null,
        actorName: obj.student?.fullName || "Student",
        actorRole: "student",
        fromStatus: null,
        toStatus: "open",
        message: "Service request submitted",
        createdAt: obj.createdAt,
      },
    ];
    if (obj.status !== "open" || (obj.staffResponse && obj.staffResponse.trim())) {
      activityHistory.push({
        _id: `legacy-updated-${obj._id}`,
        type: obj.staffResponse ? "response_added" : "status_changed",
        actor: obj.resolvedBy?._id || obj.resolvedBy || null,
        actorName: obj.resolvedBy?.fullName || "Department Staff",
        actorRole: "staff",
        fromStatus: "open",
        toStatus: obj.status,
        message: obj.staffResponse || `Status updated to ${obj.status}`,
        createdAt: obj.respondedAt || obj.updatedAt || obj.createdAt,
      });
    }
  }

  // Never expose internal storageKey in API responses
  const submittedDocuments = (Array.isArray(obj.submittedDocuments) ? obj.submittedDocuments : []).map(
    (doc) => ({
      _id: doc._id,
      requirementId: doc.requirementId || "",
      documentName: doc.documentName,
      mandatory: Boolean(doc.mandatory),
      requiresVerification: doc.requiresVerification !== false,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      status: doc.status || "pending",
      rejectionReason: doc.rejectionReason || "",
      verifiedBy: doc.verifiedBy || null,
      verifiedByName: doc.verifiedByName || "",
      verifiedAt: doc.verifiedAt || null,
      verificationHistory: Array.isArray(doc.verificationHistory)
        ? doc.verificationHistory
        : [],
      uploadedAt: doc.uploadedAt,
    })
  );

  return {
    ...obj,
    referenceId,
    responses,
    activityHistory,
    submittedDocuments,
    transferHistory: Array.isArray(obj.transferHistory) ? obj.transferHistory : [],
    lastActivityAt: obj.lastActivityAt || obj.respondedAt || obj.updatedAt || obj.createdAt,
    sla: computeRequestSla(obj),
  };
};
