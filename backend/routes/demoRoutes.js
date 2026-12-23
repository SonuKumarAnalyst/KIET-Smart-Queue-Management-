import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  getPublicDemoFlag,
  getAdminDemoStatus,
  runAdminDemoSeed,
  runAdminDemoReset,
  runAdminDemoReseed,
} from "../controllers/demoController.js";

export const publicDemoRoutes = express.Router();
publicDemoRoutes.get("/status", getPublicDemoFlag);

export const adminDemoRoutes = express.Router();
adminDemoRoutes.get("/status", protect, getAdminDemoStatus);
adminDemoRoutes.post("/seed", protect, runAdminDemoSeed);
adminDemoRoutes.post("/reset", protect, runAdminDemoReset);
adminDemoRoutes.post("/reseed", protect, runAdminDemoReseed);
