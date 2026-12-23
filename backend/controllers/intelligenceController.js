import User from "../models/User.js";
import { generateExecutiveBriefing } from "../services/geminiFlowBot.service.js";
import {
  parseIntelligenceFilters,
  getExecutiveOverview,
  getRequestAnalytics,
  getPerformanceAnalytics,
  getQueueIntelligence,
  getStaffWorkload,
  getPredictiveForecasts,
  buildOperationalRecommendations,
  buildIntelligenceCsv,
} from "../services/intelligence.service.js";

/**
 * Resolves strict server-side role & department scope for intelligence queries.
 * Students are always denied; staff are locked to their own assigned department.
 */
const resolveScopeAndFilters = async (req, expectedRole) => {
  if (!req.user || req.user.role !== expectedRole) {
    return { status: 403, message: `${expectedRole === "admin" ? "Administrator" : "Staff"} access required.` };
  }

  let departmentId = null;
  if (expectedRole === "staff") {
    const staffUser = await User.findById(req.user.id).select("department");
    if (!staffUser?.department) {
      return { status: 400, message: "Staff account is not assigned to a department." };
    }
    departmentId = staffUser.department.toString();
  }

  const parsed = parseIntelligenceFilters(req.query, {
    role: expectedRole,
    departmentId,
    isDemo: Boolean(req.user.isDemo),
  });

  if (parsed.error) {
    return { status: 400, message: parsed.error };
  }

  return { status: 200, filters: parsed.filters };
};

export const createIntelligenceHandlers = (expectedRole) => ({
  getSummary: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });

      const { filters } = ctx;
      const [overview, requests, performance, queues, workload, forecasts] = await Promise.all([
        getExecutiveOverview(filters),
        getRequestAnalytics(filters),
        getPerformanceAnalytics(filters),
        getQueueIntelligence(filters),
        getStaffWorkload(filters),
        getPredictiveForecasts(filters),
      ]);

      const recommendations = buildOperationalRecommendations({
        performance,
        queues,
        workload,
        forecasts,
      });

      res.json({
        scope: expectedRole,
        overview,
        requests,
        performance,
        queues,
        workload,
        forecasts,
        recommendations,
      });
    } catch (error) {
      console.error("Intelligence summary error:", error);
      res.status(500).json({ message: "Unable to load service intelligence summary" });
    }
  },

  getOverview: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      res.json(await getExecutiveOverview(ctx.filters));
    } catch (error) {
      console.error("Intelligence overview error:", error);
      res.status(500).json({ message: "Unable to load executive overview" });
    }
  },

  getRequests: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      res.json(await getRequestAnalytics(ctx.filters));
    } catch (error) {
      console.error("Intelligence requests error:", error);
      res.status(500).json({ message: "Unable to load request analytics" });
    }
  },

  getDepartments: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      const perf = await getPerformanceAnalytics(ctx.filters);
      res.json({ departments: perf.departments, transfers: perf.transfers });
    } catch (error) {
      console.error("Intelligence departments error:", error);
      res.status(500).json({ message: "Unable to load department performance" });
    }
  },

  getServices: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      const perf = await getPerformanceAnalytics(ctx.filters);
      res.json({ services: perf.services, availabilityTrends: perf.availabilityTrends });
    } catch (error) {
      console.error("Intelligence services error:", error);
      res.status(500).json({ message: "Unable to load service performance" });
    }
  },

  getQueues: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      res.json(await getQueueIntelligence(ctx.filters));
    } catch (error) {
      console.error("Intelligence queues error:", error);
      res.status(500).json({ message: "Unable to load queue intelligence" });
    }
  },

  getStaffWorkload: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      res.json(await getStaffWorkload(ctx.filters));
    } catch (error) {
      console.error("Intelligence staff workload error:", error);
      res.status(500).json({ message: "Unable to load staff workload intelligence" });
    }
  },

  getForecasts: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });
      res.json(await getPredictiveForecasts(ctx.filters));
    } catch (error) {
      console.error("Intelligence forecasts error:", error);
      res.status(500).json({ message: "Unable to load demand forecasts" });
    }
  },

  getRecommendations: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });

      const [performance, queues, workload, forecasts] = await Promise.all([
        getPerformanceAnalytics(ctx.filters),
        getQueueIntelligence(ctx.filters),
        getStaffWorkload(ctx.filters),
        getPredictiveForecasts(ctx.filters),
      ]);

      res.json({
        recommendations: buildOperationalRecommendations({
          performance,
          queues,
          workload,
          forecasts,
        }),
      });
    } catch (error) {
      console.error("Intelligence recommendations error:", error);
      res.status(500).json({ message: "Unable to load operational recommendations" });
    }
  },

  exportCsv: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });

      const [overview, performance, queues, workload, forecasts] = await Promise.all([
        getExecutiveOverview(ctx.filters),
        getPerformanceAnalytics(ctx.filters),
        getQueueIntelligence(ctx.filters),
        getStaffWorkload(ctx.filters),
        getPredictiveForecasts(ctx.filters),
      ]);

      const recommendations = buildOperationalRecommendations({
        performance,
        queues,
        workload,
        forecasts,
      });

      const csv = buildIntelligenceCsv({
        overview,
        performance,
        queues,
        recommendations,
      });

      const stamp = new Date().toISOString().slice(0, 10);
      const filename = `kiet-campusflow-intelligence-${expectedRole}-${stamp}.csv`;

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.setHeader("Cache-Control", "private, no-store");
      res.send(csv);
    } catch (error) {
      console.error("Intelligence CSV export error:", error);
      res.status(500).json({ message: "Unable to export intelligence report" });
    }
  },

  getAiBriefing: async (req, res) => {
    try {
      const ctx = await resolveScopeAndFilters(req, expectedRole);
      if (ctx.status !== 200) return res.status(ctx.status).json({ message: ctx.message });

      const { filters } = ctx;
      const [overview, requests, performance, queues, workload, forecasts] = await Promise.all([
        getExecutiveOverview(filters),
        getRequestAnalytics(filters),
        getPerformanceAnalytics(filters),
        getQueueIntelligence(filters),
        getStaffWorkload(filters),
        getPredictiveForecasts(filters),
      ]);

      const recommendations = buildOperationalRecommendations({
        performance,
        queues,
        workload,
        forecasts,
      });

      const briefing = await generateExecutiveBriefing({
        scope: expectedRole,
        summaryData: {
          overview,
          requests,
          performance,
          queues,
          workload,
          forecasts,
          recommendations,
        },
      });

      res.json(briefing);
    } catch (error) {
      console.error("Intelligence AI briefing error:", error);
      res.status(500).json({ message: "Unable to generate AI executive briefing" });
    }
  },
});
