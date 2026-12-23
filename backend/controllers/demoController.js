import AuditLog from "../models/AuditLog.js";
import { isDemoModeEnabled } from "../utils/demoMode.js";
import {
  getDemoEnvironmentStatus,
  seedDemoData,
  resetDemoData,
  reseedDemoData,
} from "../services/demoSeed.service.js";

const ensureAdminDemoAccess = (req, res) => {
  if (!isDemoModeEnabled()) {
    res.status(403).json({
      message: "Demo Mode is disabled in this environment (set DEMO_MODE=true to enable).",
    });
    return false;
  }
  if (!req.user || req.user.role !== "admin") {
    res.status(403).json({ message: "Administrator access required for demo controls." });
    return false;
  }
  return true;
};

/**
 * Public lightweight flag indicating whether Demo Mode is active.
 * Exposes zero credentials or database records.
 */
export const getPublicDemoFlag = (req, res) => {
  res.json({ demoModeEnabled: isDemoModeEnabled() });
};

export const getAdminDemoStatus = async (req, res) => {
  try {
    if (!ensureAdminDemoAccess(req, res)) return;
    const status = await getDemoEnvironmentStatus();
    res.json({ demoModeEnabled: true, ...status });
  } catch (error) {
    console.error("Get demo status error:", error);
    res.status(500).json({ message: "Unable to load demo environment status" });
  }
};

export const runAdminDemoSeed = async (req, res) => {
  try {
    if (!ensureAdminDemoAccess(req, res)) return;
    const result = await seedDemoData();
    await AuditLog.create({
      action: "DEMO_DATA_SEEDED",
      performedBy: req.user.id,
      details: `Demo data seeded (${result.counts.departments} depts, ${result.counts.supportRequests} requests, ${result.counts.tickets} tickets).`,
      isDemo: Boolean(req.user.isDemo),
    }).catch(() => {});
    res.json(result);
  } catch (error) {
    console.error("Admin demo seed error:", error);
    res.status(500).json({ message: "Unable to seed demo data" });
  }
};

export const runAdminDemoReset = async (req, res) => {
  try {
    if (!ensureAdminDemoAccess(req, res)) return;
    const result = await resetDemoData();
    await AuditLog.create({
      action: "DEMO_DATA_RESET",
      performedBy: req.user.id,
      details: `Demo-only records reset (${result.deleted.departments} depts, ${result.deleted.supportRequests} requests, ${result.deleted.tickets} tickets).`,
      isDemo: Boolean(req.user.isDemo),
    }).catch(() => {});
    res.json({ message: "Demo-only records cleared cleanly.", ...result });
  } catch (error) {
    console.error("Admin demo reset error:", error);
    res.status(500).json({ message: "Unable to reset demo data" });
  }
};

export const runAdminDemoReseed = async (req, res) => {
  try {
    if (!ensureAdminDemoAccess(req, res)) return;
    const result = await reseedDemoData();
    await AuditLog.create({
      action: "DEMO_DATA_RESEEDED",
      performedBy: req.user.id,
      details: `Demo environment reset and reseeded (${result.counts.departments} depts, ${result.counts.supportRequests} requests).`,
      isDemo: Boolean(req.user.isDemo),
    }).catch(() => {});
    res.json(result);
  } catch (error) {
    console.error("Admin demo reseed error:", error);
    res.status(500).json({ message: "Unable to reseed demo data" });
  }
};
