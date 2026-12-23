import crypto from "crypto";
import mongoose from "mongoose";
import QRCode from "qrcode";
import Department from "../models/Department.js";
import SupportRequest from "../models/SupportRequest.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";
import { io } from "../server.js";
import { getRoutingRecommendationFromDB } from "../services/routing.service.js";
import { assistStaffWithRequest } from "../services/geminiFlowBot.service.js";
import { serializeService } from "../utils/serviceUtils.js";
import { getDemoScopeFilter, isDemoRequest } from "../utils/demoMode.js";
import {
  ALLOWED_CATEGORIES,
  ALLOWED_STATUSES,
  generateRequestReferenceId,
  isValidStatusTransition,
  sanitizeText,
  serializeSupportRequest,
  validateCreateRequestInput,
} from "../utils/supportUtils.js";

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const populateRequest = (query) =>
  query
    .populate("student", "fullName email")
    .populate("department", "name description")
    .populate("resolvedBy", "fullName")
    .populate("responses.staff", "fullName");

export const createSupportRequest = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({ message: "Students only" });
    }

    const validation = validateCreateRequestInput(req.body || {});
    if (!validation.valid) {
      return res.status(400).json({ message: validation.errors[0], errors: validation.errors });
    }

    const { departmentId, category, subject, description } = validation.data;
    if (!isValidObjectId(departmentId)) {
      return res.status(400).json({ message: "Invalid department ID" });
    }

    const demoFilter = getDemoScopeFilter(isDemoRequest(req));
    const department = await Department.findOne({
      _id: departmentId,
      isActive: true,
      ...demoFilter,
    });
    if (!department) {
      return res.status(404).json({ message: "Department not available" });
    }

    let linkedServiceId = null;
    let linkedServiceName = "";
    if (req.body?.serviceId && isValidObjectId(req.body.serviceId)) {
      const svc = department.services?.id(req.body.serviceId);
      if (svc && svc.isActive !== false) {
        linkedServiceId = svc._id;
        linkedServiceName = svc.name;
      }
    }

    const studentUser = await User.findById(req.user.id).select("fullName");
    const studentName = studentUser?.fullName || "Student";
    const referenceId = await generateRequestReferenceId();
    const now = new Date();

    const created = await SupportRequest.create({
      referenceId,
      student: req.user.id,
      department: department._id,
      serviceId: linkedServiceId,
      serviceName: linkedServiceName,
      category,
      subject,
      description,
      status: "open",
      isDemo: isDemoRequest(req),
      lastActivityAt: now,
      activityHistory: [
        {
          type: "created",
          actor: req.user.id,
          actorName: studentName,
          actorRole: "student",
          fromStatus: null,
          toStatus: "open",
          message: `Submitted to ${department.name}`,
          createdAt: now,
        },
      ],
    });

    const populated = await populateRequest(SupportRequest.findById(created._id));
    const serialized = serializeSupportRequest(populated);

    // Emit ONLY to verified department staff room (never broadcast private details globally)
    io.to(`support_dept_${department._id}`).emit("support_request_created", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      departmentId: department._id.toString(),
      category: serialized.category,
      status: serialized.status,
      createdAt: serialized.createdAt,
    });

    res.status(201).json({
      message: `Service request ${serialized.referenceId} submitted successfully`,
      request: serialized,
    });
  } catch (error) {
    console.error("Create support request error:", error);
    res.status(500).json({ message: "Unable to send support request" });
  }
};

export const getMySupportRequests = async (req, res) => {
  try {
    if (req.user.role !== "student") {
      return res.status(403).json({ message: "Students only" });
    }

    const { status, departmentId, search } = req.query;
    const filter = { student: req.user.id, ...getDemoScopeFilter(isDemoRequest(req)) };

    if (status && status !== "all") {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      filter.status = status;
    }

    if (departmentId && departmentId !== "all") {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({ message: "Invalid department filter" });
      }
      filter.department = departmentId;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(escaped, "i");
      filter.$or = [{ referenceId: rx }, { subject: rx }, { description: rx }];
    }

    const requests = await populateRequest(
      SupportRequest.find(filter).sort({ lastActivityAt: -1, createdAt: -1 })
    );

    res.json(requests.map(serializeSupportRequest));
  } catch (error) {
    console.error("Get my support requests error:", error);
    res.status(500).json({ message: "Unable to load support requests" });
  }
};

export const getDepartmentSupportRequests = async (req, res) => {
  try {
    if (req.user.role !== "staff") {
      return res.status(403).json({ message: "Staff only" });
    }

    const staff = await User.findById(req.user.id).select("department");
    if (!staff?.department) {
      return res.status(400).json({ message: "Staff is not assigned to a department" });
    }

    const { status, category, search } = req.query;
    const filter = { department: staff.department, ...getDemoScopeFilter(isDemoRequest(req)) };

    if (status && status !== "all") {
      if (!ALLOWED_STATUSES.includes(status)) {
        return res.status(400).json({ message: "Invalid status filter" });
      }
      filter.status = status;
    }

    if (category && category !== "all") {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: "Invalid category filter" });
      }
      filter.category = category;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(escaped, "i");
      filter.$or = [{ referenceId: rx }, { subject: rx }];
    }

    const requests = await populateRequest(
      SupportRequest.find(filter).sort({ lastActivityAt: -1, createdAt: -1 })
    );

    res.json(requests.map(serializeSupportRequest));
  } catch (error) {
    console.error("Get department support requests error:", error);
    res.status(500).json({ message: "Unable to load department requests" });
  }
};

export const getAllSupportRequestsAdmin = async (req, res) => {
  try {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admins only" });
    }

    const { status, departmentId, category } = req.query;
    const filter = { ...getDemoScopeFilter(isDemoRequest(req)) };
    if (status && status !== "all" && ALLOWED_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (departmentId && departmentId !== "all" && isValidObjectId(departmentId)) {
      filter.department = departmentId;
    }
    if (category && category !== "all" && ALLOWED_CATEGORIES.includes(category)) {
      filter.category = category;
    }

    const requests = await populateRequest(
      SupportRequest.find(filter).sort({ lastActivityAt: -1, createdAt: -1 }).limit(200)
    );

    res.json(requests.map(serializeSupportRequest));
  } catch (error) {
    console.error("Admin get support requests error:", error);
    res.status(500).json({ message: "Unable to load campus support requests" });
  }
};

export const getSupportRequestById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    const request = await populateRequest(SupportRequest.findById(id));
    if (!request) {
      return res.status(404).json({ message: "Support request not found" });
    }

    if (Boolean(request.isDemo) !== isDemoRequest(req)) {
      return res.status(403).json({ message: "Not authorized to access this request" });
    }

    if (req.user.role === "student") {
      if (request.student?._id?.toString() !== req.user.id) {
        return res.status(403).json({ message: "Not authorized to view this request" });
      }
    } else if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (
        !staff?.department ||
        request.department?._id?.toString() !== staff.department.toString()
      ) {
        return res.status(403).json({ message: "Not authorized for this department" });
      }
    } else if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Not authorized" });
    }

    const serialized = serializeSupportRequest(request);

    // Attach linked service's configured document requirements (if any) for readiness display
    let serviceDocumentRequirements = [];
    if (request.serviceId && request.department?._id) {
      const deptDoc = await Department.findById(request.department._id).select("services");
      const svc = deptDoc?.services?.id(request.serviceId);
      if (svc) {
        serviceDocumentRequirements =
          svc.documentRequirements?.length > 0
            ? svc.documentRequirements
            : (svc.requiredDocuments || []).map((name, idx) => ({
                _id: `legacy-doc-${svc._id}-${idx}`,
                name,
                mandatory: true,
                allowDigitalUpload: svc.supportsDigitalRequest !== false,
                acceptedFormats: ["pdf", "jpg", "jpeg", "png"],
                maxSizeMB: 5,
                requiresVerification: true,
              }));
      }
    }

    res.json({ ...serialized, serviceDocumentRequirements });
  } catch (error) {
    console.error("Get support request by ID error:", error);
    res.status(500).json({ message: "Unable to load request details" });
  }
};

export const updateSupportRequest = async (req, res) => {
  try {
    if (req.user.role !== "staff") {
      return res.status(403).json({ message: "Staff only" });
    }

    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    const staff = await User.findById(req.user.id).select("fullName department");
    if (!staff?.department) {
      return res.status(400).json({ message: "Staff is not assigned to a department" });
    }

    const request = await SupportRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Support request not found" });
    }

    if (Boolean(request.isDemo) !== isDemoRequest(req)) {
      return res.status(403).json({ message: "Not authorized for this environment's requests" });
    }

    // Strict department authorization check
    if (request.department.toString() !== staff.department.toString()) {
      return res.status(403).json({ message: "Not authorized for this department's requests" });
    }

    const nextStatus = req.body?.status || request.status;
    if (!ALLOWED_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ message: "Invalid support status" });
    }

    if (request.status === "closed") {
      return res.status(400).json({
        message: "Closed requests cannot be modified.",
      });
    }

    if (!isValidStatusTransition(request.status, nextStatus)) {
      return res.status(400).json({
        message: `Cannot transition request from '${request.status}' to '${nextStatus}'.`,
      });
    }

    const cleanResponse = sanitizeText(req.body?.staffResponse || "", 2000);
    const statusChanged = nextStatus !== request.status;

    if (!statusChanged && !cleanResponse) {
      return res.status(400).json({
        message: "Provide a status change or a response message.",
      });
    }

    const prevStatus = request.status;
    const now = new Date();

    // Backfill legacy referenceId/activityHistory safely if missing on older docs
    if (!Array.isArray(request.responses)) request.responses = [];
    if (!Array.isArray(request.activityHistory)) request.activityHistory = [];

    if (statusChanged) {
      request.status = nextStatus;
      request.activityHistory.push({
        type: "status_changed",
        actor: staff._id,
        actorName: staff.fullName || "Department Staff",
        actorRole: "staff",
        fromStatus: prevStatus,
        toStatus: nextStatus,
        message: `Status changed from ${prevStatus} to ${nextStatus}`,
        createdAt: now,
      });
    }

    if (cleanResponse) {
      request.staffResponse = cleanResponse;
      request.responses.push({
        staff: staff._id,
        staffName: staff.fullName || "Department Staff",
        message: cleanResponse,
        statusAtResponse: request.status,
        createdAt: now,
      });
      request.activityHistory.push({
        type: "response_added",
        actor: staff._id,
        actorName: staff.fullName || "Department Staff",
        actorRole: "staff",
        fromStatus: prevStatus,
        toStatus: request.status,
        message: cleanResponse,
        createdAt: now,
      });
    }

    request.resolvedBy = staff._id;
    request.respondedAt = now;
    request.lastActivityAt = now;
    await request.save();

    const populated = await populateRequest(SupportRequest.findById(request._id));
    const serialized = serializeSupportRequest(populated);

    // Notify owning student ONLY (verified user room)
    io.to(`user_${request.student}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      hasNewResponse: Boolean(cleanResponse),
      updatedAt: serialized.lastActivityAt,
    });

    // Keep other staff in the SAME department synced
    io.to(`support_dept_${staff.department}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      updatedAt: serialized.lastActivityAt,
    });

    res.json({ message: "Support request updated", request: serialized });
  } catch (error) {
    console.error("Update support request error:", error);
    res.status(500).json({ message: "Unable to update support request" });
  }
};

/**
 * POST /api/support/routing/recommend
 * Returns explainable department & service routing recommendations from active MongoDB records.
 */
export const recommendSupportRouting = async (req, res) => {
  try {
    const subject = sanitizeText(req.body?.subject || "", 120);
    const description = sanitizeText(req.body?.description || "", 2000);
    const category = ALLOWED_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : "other";

    const result = await getRoutingRecommendationFromDB({
      subject,
      description,
      category,
      isDemo: isDemoRequest(req),
    });

    res.json(result);
  } catch (error) {
    console.error("Support routing recommendation error:", error);
    res.status(500).json({ message: "Unable to generate routing recommendation" });
  }
};

/**
 * GET /api/support/routing/destinations
 * Lists active departments and their active services for authorized staff/admin transfer modals.
 */
export const getRoutingDestinations = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or admin access required" });
    }

    const departments = await Department.find({
      isActive: true,
      ...getDemoScopeFilter(isDemoRequest(req)),
    })
      .select("_id name description isActive services createdAt updatedAt")
      .sort({ name: 1 });

    const payload = departments.map((dept) => ({
      _id: dept._id,
      name: dept.name,
      description: dept.description || "",
      services: (dept.services || [])
        .filter((s) => s.isActive !== false)
        .map((s) => {
          const serialized = serializeService(dept, s);
          return {
            _id: serialized._id,
            name: serialized.name,
            category: serialized.category,
            supportCategory: serialized.supportCategory,
            liveAvailability: serialized.liveAvailability,
          };
        }),
    }));

    res.json(payload);
  } catch (error) {
    console.error("Get routing destinations error:", error);
    res.status(500).json({ message: "Unable to load destination departments" });
  }
};

/**
 * POST /api/support/requests/:id/transfer
 * Reassigns an existing SupportRequest to another active department (and optional service),
 * preserving referenceId, responses, documents, and recording full transfer history.
 */
export const transferSupportRequest = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Only authorized staff or administrators can transfer requests" });
    }

    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid request ID" });
    }

    const { destinationDepartmentId, destinationServiceId, reason } = req.body || {};

    if (!destinationDepartmentId || !isValidObjectId(destinationDepartmentId)) {
      return res.status(400).json({ message: "A valid destination department is required" });
    }

    const cleanReason = sanitizeText(reason || "", 500);
    if (cleanReason.length < 5) {
      return res.status(400).json({ message: "Transfer reason must be at least 5 characters" });
    }

    const actor = await User.findById(req.user.id).select("fullName department role");
    if (!actor) {
      return res.status(401).json({ message: "User not found" });
    }

    const request = await SupportRequest.findById(id).populate("department", "name");
    if (!request) {
      return res.status(404).json({ message: "Support request not found" });
    }

    if (Boolean(request.isDemo) !== isDemoRequest(req)) {
      return res.status(403).json({ message: "Not authorized to transfer this request" });
    }

    // Strict department ownership check for staff (admins may transfer across departments)
    if (req.user.role === "staff") {
      if (
        !actor.department ||
        request.department._id.toString() !== actor.department.toString()
      ) {
        return res.status(403).json({ message: "Not authorized to transfer requests outside your department" });
      }
    }

    if (request.status === "closed") {
      return res.status(400).json({
        message: "Closed requests cannot be transferred.",
      });
    }

    const destDept = await Department.findOne({
      _id: destinationDepartmentId,
      isActive: true,
      ...getDemoScopeFilter(isDemoRequest(req)),
    });
    if (!destDept) {
      return res.status(404).json({ message: "Destination department not found or inactive" });
    }

    let destServiceId = null;
    let destServiceName = "";
    if (destinationServiceId) {
      if (!isValidObjectId(destinationServiceId)) {
        return res.status(400).json({ message: "Invalid destination service ID" });
      }
      const svc = destDept.services?.id(destinationServiceId);
      if (!svc || svc.isActive === false) {
        return res.status(404).json({ message: "Destination service not found or inactive in selected department" });
      }
      destServiceId = svc._id;
      destServiceName = svc.name;
    }

    const prevDeptId = request.department._id.toString();
    const prevDeptName = request.department.name || "Department";
    const prevServiceId = request.serviceId || null;
    const prevServiceName = request.serviceName || "";

    const sameDepartment = prevDeptId === destDept._id.toString();
    const sameService =
      (prevServiceId ? prevServiceId.toString() : "") ===
      (destServiceId ? destServiceId.toString() : "");

    if (sameDepartment && sameService) {
      return res.status(400).json({
        message: "Select a different destination department or service to transfer this request.",
      });
    }

    const now = new Date();
    const actorName = actor.fullName || (req.user.role === "admin" ? "Administrator" : "Department Staff");
    const actorRole = req.user.role === "admin" ? "admin" : "staff";

    if (!Array.isArray(request.transferHistory)) request.transferHistory = [];
    if (!Array.isArray(request.activityHistory)) request.activityHistory = [];

    request.department = destDept._id;
    request.serviceId = destServiceId;
    request.serviceName = destServiceName;
    request.lastActivityAt = now;

    request.transferHistory.push({
      fromDepartment: prevDeptId,
      fromDepartmentName: prevDeptName,
      toDepartment: destDept._id,
      toDepartmentName: destDept.name,
      fromServiceId: prevServiceId,
      fromServiceName: prevServiceName,
      toServiceId: destServiceId,
      toServiceName: destServiceName,
      reason: cleanReason,
      transferredBy: actor._id,
      transferredByName: actorName,
      transferredByRole: actorRole,
      createdAt: now,
    });

    const serviceSegment = destServiceName ? ` (${destServiceName})` : "";
    request.activityHistory.push({
      type: "transferred",
      actor: actor._id,
      actorName,
      actorRole,
      fromStatus: request.status,
      toStatus: request.status,
      fromDepartmentName: prevDeptName,
      toDepartmentName: destDept.name,
      fromServiceName: prevServiceName || null,
      toServiceName: destServiceName || null,
      transferReason: cleanReason,
      message: `Transferred from ${prevDeptName} to ${destDept.name}${serviceSegment}. Reason: ${cleanReason}`,
      createdAt: now,
    });

    await request.save();

    // Non-blocking audit log entry
    AuditLog.create({
      action: "SUPPORT_REQUEST_TRANSFERRED",
      performedBy: actor._id,
      targetType: "SupportRequest",
      targetId: request._id,
      details: `${request.referenceId || request._id}: ${prevDeptName} -> ${destDept.name} (${cleanReason})`,
    }).catch(() => {});

    const populated = await populateRequest(SupportRequest.findById(request._id));
    const serialized = serializeSupportRequest(populated);

    const transferPayload = {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      fromDepartmentId: prevDeptId,
      fromDepartmentName: prevDeptName,
      toDepartmentId: destDept._id.toString(),
      toDepartmentName: destDept.name,
      toServiceName: destServiceName,
      reason: cleanReason,
      status: serialized.status,
      updatedAt: serialized.lastActivityAt,
    };

    // 1. Notify owning student ONLY (verified user room)
    io.to(`user_${request.student}`).emit("support_request_transferred", transferPayload);
    io.to(`user_${request.student}`).emit("support_request_updated", {
      requestId: serialized._id,
      referenceId: serialized.referenceId,
      status: serialized.status,
      transferredTo: destDept.name,
      updatedAt: serialized.lastActivityAt,
    });

    // 2. Notify destination department staff
    io.to(`support_dept_${destDept._id}`).emit("support_request_transferred_in", transferPayload);

    // 3. Notify previous department staff so request is removed from their queue
    if (!sameDepartment) {
      io.to(`support_dept_${prevDeptId}`).emit("support_request_transferred_out", transferPayload);
    }

    // 4. Notify administrators for oversight
    io.to("admin_room").emit("support_request_transferred", transferPayload);

    res.json({
      message: `Request ${serialized.referenceId} transferred to ${destDept.name}`,
      request: serialized,
    });
  } catch (error) {
    console.error("Transfer support request error:", error);
    res.status(500).json({ message: "Unable to transfer support request" });
  }
};

/* ======================================================
   STAFF / ADMIN: AI REPLY CO-PILOT & THREAD SUMMARIZER
====================================================== */
export const aiAssistSupportRequest = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or administrator access required" });
    }

    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return res.status(400).json({ message: "Invalid support request ID" });
    }

    const mode = req.body?.mode === "summary" ? "summary" : "reply";
    const request = await populateRequest(SupportRequest.findById(id));
    if (!request) {
      return res.status(404).json({ message: "Service request not found" });
    }

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      const reqDeptId = request.department?._id?.toString() || request.department?.toString();
      if (!staff?.department || reqDeptId !== staff.department.toString()) {
        return res.status(403).json({
          message: "You can only use AI Assist on requests assigned to your department",
        });
      }
    }

    const serialized = serializeSupportRequest(request);
    const result = await assistStaffWithRequest({ request: serialized, mode });
    res.json(result);
  } catch (error) {
    console.error("Staff AI assist error:", error);
    res.status(500).json({ message: "Unable to run AI Assist right now" });
  }
};

/* ======================================================
   PUBLIC QR VERIFICATION PORTAL (PRIVACY-SAFE PROOF)
====================================================== */
export const verifySupportSlipByReferenceId = async (req, res) => {
  try {
    const rawRef = sanitizeText(req.params?.referenceId || "", 40).toUpperCase();
    if (!rawRef || !/^CF-[A-Z0-9-]+$/.test(rawRef)) {
      return res.status(400).json({ verified: false, message: "Invalid CampusFlow reference ID format." });
    }

    const request = await SupportRequest.findOne({ referenceId: rawRef })
      .populate("department", "name")
      .populate("student", "fullName")
      .populate("resolvedBy", "fullName");

    if (!request) {
      return res.status(404).json({
        verified: false,
        referenceId: rawRef,
        message: "No official KIET CampusFlow record found for this reference ID.",
      });
    }

    const frontendBase = (
      process.env.FRONTEND_BASE_URL || "https://kietsmartqueue.netlify.app"
    ).replace(/\/+$/, "");
    const verifyUrl = `${frontendBase}/#/verify/${encodeURIComponent(request.referenceId)}`;

    let qrDataUrl = "";
    try {
      qrDataUrl = await QRCode.toDataURL(verifyUrl, {
        width: 220,
        margin: 1,
        color: { dark: "#02324D", light: "#FFFFFF" },
      });
    } catch {
      qrDataUrl = "";
    }

    const verificationHash = crypto
      .createHash("sha256")
      .update(
        `${request.referenceId}|${request._id}|${request.createdAt?.toISOString() || ""}|${request.department?._id || ""}`
      )
      .digest("hex")
      .slice(0, 16)
      .toUpperCase();

    const verifiedDocs = (request.submittedDocuments || [])
      .filter((d) => d.status === "verified")
      .map((d) => d.documentName);

    const latestResp =
      Array.isArray(request.responses) && request.responses.length > 0
        ? request.responses[request.responses.length - 1]
        : null;

    res.json({
      verified: true,
      institution: "KIET Deemed to be University, Ghaziabad",
      platform: "KIET CampusFlow",
      referenceId: request.referenceId,
      status: request.status,
      departmentName: request.department?.name || "KIET Department",
      serviceName: request.serviceName || "Campus Service Request",
      category: request.category,
      subject: request.subject,
      studentInitials: request.student?.fullName
        ? request.student.fullName
            .split(/\s+/)
            .map((part, idx) => (idx === 0 ? part : `${part[0]}.`))
            .join(" ")
        : "KIET Student",
      submittedAt: request.createdAt,
      lastUpdatedAt: request.lastActivityAt || request.respondedAt || request.updatedAt,
      approvedBy:
        request.resolvedBy?.fullName || latestResp?.staffName || "Authorized Department Office",
      verifiedDocuments: verifiedDocs,
      verificationHash,
      verifyUrl,
      qrDataUrl,
    });
  } catch (error) {
    console.error("Verify slip error:", error.message);
    res.status(500).json({ verified: false, message: "Unable to verify record right now." });
  }
};
