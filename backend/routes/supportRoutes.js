import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  createSupportRequest,
  getMySupportRequests,
  getDepartmentSupportRequests,
  getAllSupportRequestsAdmin,
  getSupportRequestById,
  updateSupportRequest,
  recommendSupportRouting,
  getRoutingDestinations,
  transferSupportRequest,
  verifySupportSlipByReferenceId,
} from "../controllers/supportController.js";

const router = express.Router();

// Public QR Authenticity Verification (privacy-safe)
router.get("/verify/:referenceId", verifySupportSlipByReferenceId);

router.post("/routing/recommend", protect, recommendSupportRouting);
router.get("/routing/destinations", protect, getRoutingDestinations);
router.post("/requests", protect, createSupportRequest);
router.get("/requests/mine", protect, getMySupportRequests);
router.get("/requests/department", protect, getDepartmentSupportRequests);
router.get("/requests/admin", protect, getAllSupportRequestsAdmin);
router.get("/requests/:id", protect, getSupportRequestById);
router.put("/requests/:id", protect, updateSupportRequest);
router.post("/requests/:id/transfer", protect, transferSupportRequest);

export default router;
