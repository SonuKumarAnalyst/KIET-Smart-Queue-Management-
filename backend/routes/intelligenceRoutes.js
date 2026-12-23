import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { createIntelligenceHandlers } from "../controllers/intelligenceController.js";

export const createIntelligenceRouter = (expectedRole) => {
  const router = express.Router();
  const h = createIntelligenceHandlers(expectedRole);

  router.get("/summary", protect, h.getSummary);
  router.get("/overview", protect, h.getOverview);
  router.get("/requests", protect, h.getRequests);
  router.get("/departments", protect, h.getDepartments);
  router.get("/services", protect, h.getServices);
  router.get("/queues", protect, h.getQueues);
  router.get("/staff-workload", protect, h.getStaffWorkload);
  router.get("/forecasts", protect, h.getForecasts);
  router.get("/recommendations", protect, h.getRecommendations);
  router.get("/export", protect, h.exportCsv);
  router.post("/ai-briefing", protect, h.getAiBriefing);

  return router;
};

export const adminIntelligenceRoutes = createIntelligenceRouter("admin");
export const staffIntelligenceRoutes = createIntelligenceRouter("staff");
