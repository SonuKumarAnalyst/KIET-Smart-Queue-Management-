import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import Department from "../models/Department.js";
import Queue from "../models/Queue.js";
import Ticket from "../models/Ticket.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";
import { io } from "../server.js";
import { getDemoScopeFilter, isDemoModeEnabled, isDemoRequest } from "../utils/demoMode.js";
import {
  SERVICE_CATEGORIES,
  serializeService,
  validateServicePayload,
} from "../utils/serviceUtils.js";
import {
  AVAILABILITY_STATUSES,
  resolveEffectiveAvailability,
  validateAvailabilityUpdate,
  validateSchedulePayload,
} from "../utils/availabilityUtils.js";

const emitAvailabilityUpdate = (department, service) => {
  const liveAvailability = resolveEffectiveAvailability(service);
  const safePayload = {
    serviceId: service._id.toString(),
    serviceName: service.name,
    departmentId: department._id.toString(),
    departmentName: department.name,
    liveAvailability,
  };
  io.to("services_directory").emit("service_availability_updated", safePayload);
  io.to(`support_dept_${department._id}`).emit("service_availability_updated", safePayload);
  io.to("admin_room").emit("service_availability_updated", safePayload);
  return liveAvailability;
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const matchesSearch = (serialized, query) => {
  if (!query) return true;
  const q = query.toLowerCase();
  return (
    serialized.name.toLowerCase().includes(q) ||
    serialized.shortDescription.toLowerCase().includes(q) ||
    serialized.detailedDescription.toLowerCase().includes(q) ||
    serialized.department.name.toLowerCase().includes(q) ||
    serialized.category.toLowerCase().includes(q) ||
    serialized.requiredDocuments.some((doc) => doc.toLowerCase().includes(q))
  );
};

const resolveOptionalDemoFlag = (req) => {
  if (req.user) return Boolean(req.user.isDemo);
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const decoded = jwt.verify(authHeader.split(" ")[1], process.env.JWT_SECRET);
      if (decoded?.isDemo && isDemoModeEnabled()) return true;
    } catch {
      // Ignore invalid token on public discovery
    }
  }
  return false;
};

/* ======================================================
   PUBLIC / STUDENT: LIST ACTIVE CAMPUS SERVICES
====================================================== */
export const listActiveServices = async (req, res) => {
  try {
    const { search, departmentId, category, digitalOnly, availability } = req.query;

    const deptFilter = {
      isActive: true,
      ...getDemoScopeFilter(resolveOptionalDemoFlag(req)),
    };
    if (departmentId && departmentId !== "all") {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({ message: "Invalid department ID" });
      }
      deptFilter._id = departmentId;
    }

    if (category && category !== "all" && !SERVICE_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: "Invalid category filter" });
    }

    if (
      availability &&
      availability !== "all" &&
      availability !== "not-updated" &&
      !AVAILABILITY_STATUSES.includes(availability)
    ) {
      return res.status(400).json({ message: "Invalid availability filter" });
    }

    const departments = await Department.find(deptFilter)
      .select("_id name description isActive services createdAt updatedAt")
      .sort({ name: 1 });

    const results = [];
    for (const dept of departments) {
      for (const svc of dept.services || []) {
        if (svc.isActive === false) continue;
        const serialized = serializeService(dept, svc);
        if (category && category !== "all" && serialized.category !== category) continue;
        if (digitalOnly === "true" && !serialized.supportsDigitalRequest) continue;
        if (
          availability &&
          availability !== "all" &&
          serialized.liveAvailability?.status !== availability
        ) {
          continue;
        }
        if (search && !matchesSearch(serialized, String(search).trim())) continue;
        results.push(serialized);
      }
    }

    res.json(results);
  } catch (error) {
    console.error("List active services error:", error);
    res.status(500).json({ message: "Unable to load campus services" });
  }
};

/* ======================================================
   PUBLIC / STUDENT: GET SERVICES BY DEPARTMENT
====================================================== */
export const getServicesByDepartment = async (req, res) => {
  try {
    const { departmentId } = req.params;
    if (!isValidObjectId(departmentId)) {
      return res.status(400).json({ message: "Invalid department ID" });
    }

    const department = await Department.findOne({ _id: departmentId, isActive: true })
      .select("_id name description isActive services createdAt updatedAt");

    if (!department) {
      return res.status(404).json({ message: "Department not found" });
    }

    const activeServices = (department.services || [])
      .filter((s) => s.isActive !== false)
      .map((s) => serializeService(department, s));

    res.json(activeServices);
  } catch (error) {
    console.error("Get services by department error:", error);
    res.status(500).json({ message: "Unable to load department services" });
  }
};

/* ======================================================
   PUBLIC / AUTH: GET SINGLE SERVICE DETAILS
====================================================== */
export const getServiceById = async (req, res) => {
  try {
    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const department = await Department.findOne({ "services._id": serviceId })
      .select("_id name description isActive services createdAt updatedAt");

    if (!department) {
      return res.status(404).json({ message: "Service not found" });
    }

    const service = department.services.id(serviceId);
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    // Public/student callers can only view active services of active departments
    const role = req.user?.role;
    const isPrivileged = role === "admin" || role === "staff";
    if (!isPrivileged && (!department.isActive || service.isActive === false)) {
      return res.status(404).json({ message: "Service is currently unavailable" });
    }

    res.json(serializeService(department, service));
  } catch (error) {
    console.error("Get service by ID error:", error);
    res.status(500).json({ message: "Unable to load service details" });
  }
};

/* ======================================================
   STAFF / ADMIN: MANAGE SERVICES LIST
====================================================== */
export const listManagedServices = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { search, departmentId, category, status } = req.query;
    const deptFilter = { ...getDemoScopeFilter(isDemoRequest(req)) };

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department) {
        return res.status(400).json({ message: "Staff is not assigned to a department" });
      }
      deptFilter._id = staff.department;
    } else if (departmentId && departmentId !== "all") {
      if (!isValidObjectId(departmentId)) {
        return res.status(400).json({ message: "Invalid department ID" });
      }
      deptFilter._id = departmentId;
    }

    const departments = await Department.find(deptFilter)
      .select("_id name description isActive services createdAt updatedAt")
      .sort({ name: 1 });

    const results = [];
    for (const dept of departments) {
      for (const svc of dept.services || []) {
        const serialized = serializeService(dept, svc);
        if (category && category !== "all" && serialized.category !== category) continue;
        if (status === "active" && !serialized.isActive) continue;
        if (status === "inactive" && serialized.isActive) continue;
        if (status === "incomplete" && !serialized.isIncomplete) continue;
        if (search && !matchesSearch(serialized, String(search).trim())) continue;
        results.push(serialized);
      }
    }

    res.json(results);
  } catch (error) {
    console.error("List managed services error:", error);
    res.status(500).json({ message: "Unable to load services" });
  }
};

/* ======================================================
   STAFF / ADMIN: CREATE SERVICE
====================================================== */
export const createService = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const validation = validateServicePayload(req.body, { partial: false });
    if (!validation.valid) {
      return res.status(400).json({ message: validation.errors[0], errors: validation.errors });
    }

    let targetDeptId = req.body?.departmentId;
    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department) {
        return res.status(400).json({ message: "Staff is not assigned to a department" });
      }
      if (targetDeptId && String(targetDeptId) !== staff.department.toString()) {
        return res.status(403).json({
          message: "Staff can only manage services for their assigned department",
        });
      }
      targetDeptId = staff.department;
    }

    if (!targetDeptId || !isValidObjectId(targetDeptId)) {
      return res.status(400).json({ message: "Valid department ID is required" });
    }

    const department = await Department.findById(targetDeptId);
    if (!department) {
      return res.status(404).json({ message: "Department not found" });
    }

    const duplicate = department.services.some(
      (s) => s.name.trim().toLowerCase() === validation.data.name.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({
        message: "A service with this name already exists in this department",
      });
    }

    department.services.push({
      ...validation.data,
      updatedBy: req.user.id,
    });
    await department.save();

    const createdService = department.services[department.services.length - 1];

    if (req.user.role === "admin") {
      await AuditLog.create({
        action: "CREATE_SERVICE",
        performedBy: req.user.id,
        details: `Created service '${createdService.name}' in department '${department.name}'`,
        targetId: createdService._id,
      });
    }

    res.status(201).json({
      message: "Service created successfully",
      service: serializeService(department, createdService),
    });
  } catch (error) {
    console.error("Create service error:", error);
    res.status(500).json({ message: "Unable to create service" });
  }
};

/* ======================================================
   STAFF / ADMIN: UPDATE SERVICE
====================================================== */
export const updateService = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const validation = validateServicePayload(req.body, { partial: true });
    if (!validation.valid) {
      return res.status(400).json({ message: validation.errors[0], errors: validation.errors });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) {
      return res.status(404).json({ message: "Service not found" });
    }

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized to edit services for another department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    if (validation.data.name) {
      const duplicate = department.services.some(
        (s) =>
          s._id.toString() !== serviceId &&
          s.name.trim().toLowerCase() === validation.data.name.toLowerCase()
      );
      if (duplicate) {
        return res.status(409).json({
          message: "Another service with this name already exists in this department",
        });
      }
    }

    Object.assign(service, validation.data, { updatedBy: req.user.id });
    await department.save();

    if (req.user.role === "admin") {
      await AuditLog.create({
        action: "UPDATE_SERVICE",
        performedBy: req.user.id,
        details: `Updated service '${service.name}' in department '${department.name}'`,
        targetId: service._id,
      });
    }

    res.json({
      message: "Service updated successfully",
      service: serializeService(department, service),
    });
  } catch (error) {
    console.error("Update service error:", error);
    res.status(500).json({ message: "Unable to update service" });
  }
};

/* ======================================================
   STAFF / ADMIN: TOGGLE SERVICE AVAILABILITY
====================================================== */
export const updateServiceStatus = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) {
      return res.status(404).json({ message: "Service not found" });
    }

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized to modify services for another department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) {
      return res.status(404).json({ message: "Service not found" });
    }

    service.isActive =
      req.body?.isActive !== undefined ? Boolean(req.body.isActive) : !service.isActive;
    service.updatedBy = req.user.id;
    await department.save();

    if (req.user.role === "admin") {
      await AuditLog.create({
        action: "TOGGLE_SERVICE_STATUS",
        performedBy: req.user.id,
        details: `${service.isActive ? "Activated" : "Deactivated"} service '${service.name}' in '${department.name}'`,
        targetId: service._id,
      });
    }

    res.json({
      message: `Service ${service.isActive ? "activated" : "deactivated"}`,
      service: serializeService(department, service),
    });
  } catch (error) {
    console.error("Toggle service status error:", error);
    res.status(500).json({ message: "Unable to update service availability" });
  }
};

/* ======================================================
   PUBLIC / STUDENT: GET LIVE AVAILABILITY FOR A SERVICE
====================================================== */
export const getServiceAvailability = async (req, res) => {
  try {
    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const department = await Department.findOne({ "services._id": serviceId })
      .select("_id name isActive services");
    if (!department || !department.isActive) {
      return res.status(404).json({ message: "Service not found" });
    }

    const service = department.services.id(serviceId);
    if (!service || service.isActive === false) {
      return res.status(404).json({ message: "Service not available" });
    }

    res.json({
      serviceId: service._id,
      serviceName: service.name,
      departmentId: department._id,
      departmentName: department.name,
      liveAvailability: resolveEffectiveAvailability(service),
    });
  } catch (error) {
    console.error("Get service availability error:", error);
    res.status(500).json({ message: "Unable to load service availability" });
  }
};

/* ======================================================
   STAFF / ADMIN: UPDATE LIVE SERVICE AVAILABILITY
====================================================== */
export const updateServiceAvailability = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const validation = validateAvailabilityUpdate(req.body);
    if (!validation.valid) {
      return res.status(400).json({ message: validation.errors[0], errors: validation.errors });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) return res.status(404).json({ message: "Service not found" });

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized to update availability for another department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) return res.status(404).json({ message: "Service not found" });

    const actor = await User.findById(req.user.id).select("fullName");
    const actorName = actor?.fullName || (req.user.role === "admin" ? "Administrator" : "Department Staff");
    const previousStatus = resolveEffectiveAvailability(service).status;
    const now = new Date();

    service.availability = {
      status: validation.data.status,
      isManualOverride: true,
      overrideExpiresAt: validation.data.overrideExpiresAt,
      operationalNote: validation.data.operationalNote,
      expectedReopenAt: validation.data.expectedReopenAt,
      maxCapacity: validation.data.maxCapacity,
      lastUpdatedAt: now,
      updatedBy: req.user.id,
      updatedByName: actorName,
    };

    if (!Array.isArray(service.availabilityHistory)) service.availabilityHistory = [];
    service.availabilityHistory.unshift({
      previousStatus,
      newStatus: validation.data.status,
      operationalNote: validation.data.operationalNote,
      expectedReopenAt: validation.data.expectedReopenAt,
      changedBy: req.user.id,
      changedByName: actorName,
      changedByRole: req.user.role,
      createdAt: now,
    });
    if (service.availabilityHistory.length > 50) {
      service.availabilityHistory = service.availabilityHistory.slice(0, 50);
    }

    await department.save();

    if (req.user.role === "admin") {
      await AuditLog.create({
        action: "UPDATE_SERVICE_AVAILABILITY",
        performedBy: req.user.id,
        details: `Set '${service.name}' (${department.name}) availability to ${validation.data.status}`,
        targetId: service._id,
      });
    }

    emitAvailabilityUpdate(department, service);

    res.json({
      message: "Service availability updated",
      service: serializeService(department, service),
    });
  } catch (error) {
    console.error("Update service availability error:", error);
    res.status(500).json({ message: "Unable to update service availability" });
  }
};

/* ======================================================
   STAFF / ADMIN: RESTORE NORMAL AVAILABILITY
====================================================== */
export const restoreServiceAvailability = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) return res.status(404).json({ message: "Service not found" });

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized for this department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) return res.status(404).json({ message: "Service not found" });

    const actor = await User.findById(req.user.id).select("fullName");
    const actorName = actor?.fullName || "Department Staff";
    const previousStatus = resolveEffectiveAvailability(service).status;
    const now = new Date();

    const hasSchedule =
      Array.isArray(service.schedule?.workingDays) &&
      service.schedule.workingDays.length > 0 &&
      service.schedule.openTime &&
      service.schedule.closeTime;

    service.availability = {
      status: hasSchedule ? "not-updated" : "available",
      isManualOverride: false,
      overrideExpiresAt: null,
      operationalNote: "",
      expectedReopenAt: null,
      maxCapacity: service.availability?.maxCapacity ?? null,
      lastUpdatedAt: now,
      updatedBy: req.user.id,
      updatedByName: actorName,
    };

    const resolvedAfter = resolveEffectiveAvailability(service, now);

    if (!Array.isArray(service.availabilityHistory)) service.availabilityHistory = [];
    service.availabilityHistory.unshift({
      previousStatus,
      newStatus: resolvedAfter.status,
      operationalNote: hasSchedule
        ? "Restored to operational schedule"
        : "Restored to normal availability",
      expectedReopenAt: null,
      changedBy: req.user.id,
      changedByName: actorName,
      changedByRole: req.user.role,
      createdAt: now,
    });
    if (service.availabilityHistory.length > 50) {
      service.availabilityHistory = service.availabilityHistory.slice(0, 50);
    }

    await department.save();
    emitAvailabilityUpdate(department, service);

    res.json({
      message: "Normal availability restored",
      service: serializeService(department, service),
    });
  } catch (error) {
    console.error("Restore service availability error:", error);
    res.status(500).json({ message: "Unable to restore availability" });
  }
};

/* ======================================================
   STAFF / ADMIN: CONFIGURE OPERATIONAL SCHEDULE
====================================================== */
export const updateServiceSchedule = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const validation = validateSchedulePayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({ message: validation.errors[0], errors: validation.errors });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) return res.status(404).json({ message: "Service not found" });

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized to update schedules for another department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) return res.status(404).json({ message: "Service not found" });

    service.schedule = validation.data;
    service.updatedBy = req.user.id;
    await department.save();

    emitAvailabilityUpdate(department, service);

    res.json({
      message: "Operational schedule saved",
      service: serializeService(department, service),
    });
  } catch (error) {
    console.error("Update service schedule error:", error);
    res.status(500).json({ message: "Unable to update operational schedule" });
  }
};

/* ======================================================
   STAFF / ADMIN: GET AVAILABILITY CHANGE HISTORY
====================================================== */
export const getServiceAvailabilityHistory = async (req, res) => {
  try {
    if (!["staff", "admin"].includes(req.user.role)) {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }

    const { serviceId } = req.params;
    if (!isValidObjectId(serviceId)) {
      return res.status(400).json({ message: "Invalid service ID" });
    }

    const department = await Department.findOne({ "services._id": serviceId });
    if (!department) return res.status(404).json({ message: "Service not found" });

    if (req.user.role === "staff") {
      const staff = await User.findById(req.user.id).select("department");
      if (!staff?.department || department._id.toString() !== staff.department.toString()) {
        return res.status(403).json({
          message: "Not authorized for this department",
        });
      }
    }

    const service = department.services.id(serviceId);
    if (!service) return res.status(404).json({ message: "Service not found" });

    res.json({
      serviceId: service._id,
      serviceName: service.name,
      departmentName: department.name,
      history: service.availabilityHistory || [],
    });
  } catch (error) {
    console.error("Get availability history error:", error);
    res.status(500).json({ message: "Unable to load availability history" });
  }
};

/* ======================================================
   PUBLIC TV / KIOSK DISPLAY BOARD (PRIVACY-SAFE, ZERO PII)
====================================================== */
export const getPublicDisplayBoard = async (req, res) => {
  try {
    // Use demo scope automatically when DEMO_MODE is active and no non-demo token is forced
    const useDemo = isDemoModeEnabled() ? true : resolveOptionalDemoFlag(req);
    const demoFilter = getDemoScopeFilter(useDemo);

    const departments = await Department.find({ isActive: true, ...demoFilter })
      .select("_id name description services")
      .sort({ name: 1 });

    const deptIds = departments.map((d) => d._id);
    const queues = await Queue.find({ department: { $in: deptIds } }).lean();
    const queueByDept = new Map(queues.map((q) => [q.department.toString(), q]));

    const queueIds = queues.map((q) => q._id);
    const activeTickets = await Ticket.find({
      queue: { $in: queueIds },
      status: { $in: ["serving", "waiting", "hold"] },
    })
      .select("queue ticketNumber status priority calledAt joinedAt")
      .sort({ priority: -1, joinedAt: 1 })
      .lean();

    const ticketsByQueue = new Map();
    for (const t of activeTickets) {
      const qId = t.queue.toString();
      if (!ticketsByQueue.has(qId)) ticketsByQueue.set(qId, []);
      ticketsByQueue.get(qId).push(t);
    }

    const counters = departments.map((dept) => {
      const q = queueByDept.get(dept._id.toString());
      const qTickets = q ? ticketsByQueue.get(q._id.toString()) || [] : [];
      const serving = qTickets
        .filter((t) => t.status === "serving")
        .map((t) => ({ ticketNumber: t.ticketNumber, priority: t.priority }));
      const waitingList = qTickets
        .filter((t) => t.status === "waiting")
        .slice(0, 3)
        .map((t) => t.ticketNumber);
      const waitingCount = qTickets.filter((t) => t.status === "waiting").length;

      const services = (dept.services || [])
        .filter((s) => s.isActive !== false)
        .map((s) => {
          const live = resolveEffectiveAvailability(s);
          return {
            name: s.name,
            status: live.status,
            note: live.operationalNote || "",
          };
        });

      return {
        departmentId: dept._id.toString(),
        departmentName: dept.name,
        isOpen: q ? q.isOpen !== false : true,
        isPaused: q ? Boolean(q.isPaused) : false,
        avgServiceTime: q?.averageServiceTime || 5,
        serving,
        nextUp: waitingList,
        waitingCount,
        services,
      };
    });

    const totalServing = counters.reduce((acc, c) => acc + c.serving.length, 0);
    const totalWaiting = counters.reduce((acc, c) => acc + c.waitingCount, 0);

    res.json({
      updatedAt: new Date().toISOString(),
      campus: "KIET Deemed to be University, Ghaziabad",
      summary: {
        activeDepartments: counters.length,
        totalServing,
        totalWaiting,
      },
      counters,
    });
  } catch (error) {
    console.error("Public display board error:", error);
    res.status(500).json({ message: "Unable to load display board data" });
  }
};
