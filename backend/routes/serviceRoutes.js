import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  listActiveServices,
  getServicesByDepartment,
  getServiceById,
  listManagedServices,
  createService,
  updateService,
  updateServiceStatus,
  getServiceAvailability,
  updateServiceAvailability,
  restoreServiceAvailability,
  updateServiceSchedule,
  getServiceAvailabilityHistory,
  getPublicDisplayBoard,
} from "../controllers/serviceController.js";

const router = express.Router();

// Staff/Admin management routes (declared before /:serviceId)
router.get("/manage", protect, listManagedServices);
router.post("/", protect, createService);
router.put("/:serviceId", protect, updateService);
router.patch("/:serviceId/status", protect, updateServiceStatus);

// Phase 5: Live Availability, Operational Schedule & History
router.get("/:serviceId/availability", getServiceAvailability);
router.patch("/:serviceId/availability", protect, updateServiceAvailability);
router.post("/:serviceId/availability/restore", protect, restoreServiceAvailability);
router.get("/:serviceId/availability/history", protect, getServiceAvailabilityHistory);
router.put("/:serviceId/schedule", protect, updateServiceSchedule);

// Public / Student directory routes
router.get("/display-board", getPublicDisplayBoard);
router.get("/", listActiveServices);
router.get("/department/:departmentId", getServicesByDepartment);
router.get("/:serviceId", getServiceById);

export default router;
