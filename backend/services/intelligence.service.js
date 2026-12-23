import mongoose from "mongoose";
import SupportRequest from "../models/SupportRequest.js";
import Department from "../models/Department.js";
import Queue from "../models/Queue.js";
import Ticket from "../models/Ticket.js";
import User from "../models/User.js";
import { ALLOWED_CATEGORIES, ALLOWED_STATUSES } from "../utils/supportUtils.js";
import { getDemoScopeFilter } from "../utils/demoMode.js";

const DEFAULT_TIMEZONE = process.env.CAMPUS_TIMEZONE || "Asia/Kolkata";
const MAX_RANGE_DAYS = 365;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
const round1 = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 10) / 10 : null);
const round2 = (n) => (typeof n === "number" && Number.isFinite(n) ? Math.round(n * 100) / 100 : null);

/**
 * Parses and validates date range & entity filters.
 * Enforces server-side department scoping for staff users.
 */
export const parseIntelligenceFilters = (
  query = {},
  scope = { role: "admin", departmentId: null, isDemo: false }
) => {
  const preset = ["today", "7d", "30d", "90d", "custom"].includes(query.range)
    ? query.range
    : "30d";

  const now = new Date();
  let startDate;
  let endDate = new Date(now);
  let rangeLabel = "Last 30 days";

  if (preset === "today") {
    startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);
    rangeLabel = "Today";
  } else if (preset === "7d") {
    startDate = new Date(now.getTime() - 7 * MS_PER_DAY);
    rangeLabel = "Last 7 days";
  } else if (preset === "90d") {
    startDate = new Date(now.getTime() - 90 * MS_PER_DAY);
    rangeLabel = "Last 90 days";
  } else if (preset === "custom") {
    if (!query.startDate || !query.endDate) {
      return { error: "Custom range requires both startDate and endDate (YYYY-MM-DD)." };
    }
    startDate = new Date(`${query.startDate}T00:00:00.000+05:30`);
    endDate = new Date(`${query.endDate}T23:59:59.999+05:30`);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      return { error: "Invalid custom date format. Use YYYY-MM-DD." };
    }
    if (startDate > endDate) {
      return { error: "startDate cannot be after endDate." };
    }
    const diffDays = (endDate.getTime() - startDate.getTime()) / MS_PER_DAY;
    if (diffDays > MAX_RANGE_DAYS) {
      return { error: `Date range cannot exceed ${MAX_RANGE_DAYS} days.` };
    }
    rangeLabel = `${query.startDate} to ${query.endDate}`;
  } else {
    startDate = new Date(now.getTime() - 30 * MS_PER_DAY);
    rangeLabel = "Last 30 days";
  }

  const durationMs = Math.max(MS_PER_DAY, endDate.getTime() - startDate.getTime());
  const prevEnd = new Date(startDate.getTime() - 1);
  const prevStart = new Date(startDate.getTime() - durationMs);

  let departmentId = null;
  if (scope.role === "staff") {
    if (!scope.departmentId || !isValidObjectId(scope.departmentId)) {
      return { error: "Staff account is not assigned to a valid department." };
    }
    departmentId = new mongoose.Types.ObjectId(scope.departmentId);
  } else if (query.departmentId && query.departmentId !== "all") {
    if (!isValidObjectId(query.departmentId)) {
      return { error: "Invalid departmentId filter." };
    }
    departmentId = new mongoose.Types.ObjectId(query.departmentId);
  }

  let serviceId = null;
  if (query.serviceId && query.serviceId !== "all") {
    if (!isValidObjectId(query.serviceId)) {
      return { error: "Invalid serviceId filter." };
    }
    serviceId = new mongoose.Types.ObjectId(query.serviceId);
  }

  let status = null;
  if (query.status && query.status !== "all") {
    if (!ALLOWED_STATUSES.includes(query.status)) {
      return { error: "Invalid status filter." };
    }
    status = query.status;
  }

  let category = null;
  if (query.category && query.category !== "all") {
    if (!ALLOWED_CATEGORIES.includes(query.category)) {
      return { error: "Invalid category filter." };
    }
    category = query.category;
  }

  return {
    error: null,
    filters: {
      preset,
      rangeLabel,
      timezone: DEFAULT_TIMEZONE,
      startDate,
      endDate,
      prevStart,
      prevEnd,
      departmentId,
      serviceId,
      status,
      category,
      role: scope.role,
      isDemo: Boolean(scope.isDemo),
    },
  };
};

const buildRequestMatch = (filters, usePrevious = false) => {
  const match = {
    ...getDemoScopeFilter(filters.isDemo),
    createdAt: {
      $gte: usePrevious ? filters.prevStart : filters.startDate,
      $lte: usePrevious ? filters.prevEnd : filters.endDate,
    },
  };
  if (filters.departmentId) match.department = filters.departmentId;
  if (filters.serviceId) match.serviceId = filters.serviceId;
  if (filters.status) match.status = filters.status;
  if (filters.category) match.category = filters.category;
  return match;
};

const pctChange = (current, previous) => {
  if (previous === null || previous === undefined || previous === 0) return null;
  if (current === null || current === undefined) return null;
  return round1(((current - previous) / previous) * 100);
};

/**
 * 1. Executive Overview with honest period-over-period comparisons
 */
export const getExecutiveOverview = async (filters) => {
  const aggregatePeriod = async (match) => {
    const [result] = await SupportRequest.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          open: { $sum: { $cond: [{ $eq: ["$status", "open"] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ["$status", "in-progress"] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } },
          closed: { $sum: { $cond: [{ $eq: ["$status", "closed"] }, 1, 0] } },
          visitRequired: { $sum: { $cond: [{ $eq: ["$status", "visit-required"] }, 1, 0] } },
          avgResolutionMs: {
            $avg: {
              $cond: [
                { $in: ["$status", ["resolved", "closed"]] },
                {
                  $max: [
                    0,
                    {
                      $subtract: [
                        { $ifNull: ["$respondedAt", { $ifNull: ["$lastActivityAt", "$updatedAt"] }] },
                        "$createdAt",
                      ],
                    },
                  ],
                },
                null,
              ],
            },
          },
        },
      },
    ]);

    if (!result) {
      return {
        totalRequests: 0,
        openRequests: 0,
        inProgressRequests: 0,
        resolvedRequests: 0,
        closedRequests: 0,
        visitRequiredRequests: 0,
        resolutionRate: null,
        avgResolutionHours: null,
      };
    }

    const completed = result.resolved + result.closed;
    return {
      totalRequests: result.total,
      openRequests: result.open,
      inProgressRequests: result.inProgress,
      resolvedRequests: result.resolved,
      closedRequests: result.closed,
      visitRequiredRequests: result.visitRequired,
      resolutionRate: result.total > 0 ? round1((completed / result.total) * 100) : null,
      avgResolutionHours:
        typeof result.avgResolutionMs === "number"
          ? round1(result.avgResolutionMs / MS_PER_HOUR)
          : null,
    };
  };

  const [current, previous] = await Promise.all([
    aggregatePeriod(buildRequestMatch(filters, false)),
    aggregatePeriod(buildRequestMatch(filters, true)),
  ]);

  const hasPreviousData = previous.totalRequests > 0;

  return {
    period: {
      label: filters.rangeLabel,
      startDate: filters.startDate.toISOString(),
      endDate: filters.endDate.toISOString(),
      timezone: filters.timezone,
    },
    comparisonPeriod: {
      available: hasPreviousData,
      startDate: filters.prevStart.toISOString(),
      endDate: filters.prevEnd.toISOString(),
      previousTotalRequests: previous.totalRequests,
    },
    metrics: current,
    comparisons: hasPreviousData
      ? {
          totalRequestsPct: pctChange(current.totalRequests, previous.totalRequests),
          resolutionRateDelta:
            current.resolutionRate !== null && previous.resolutionRate !== null
              ? round1(current.resolutionRate - previous.resolutionRate)
              : null,
          avgResolutionHoursPct: pctChange(
            current.avgResolutionHours,
            previous.avgResolutionHours
          ),
        }
      : null,
  };
};

/**
 * 2. Request Demand Analytics (Daily / Weekly / Monthly + Distributions)
 */
export const getRequestAnalytics = async (filters) => {
  const match = buildRequestMatch(filters, false);
  const tz = filters.timezone;

  const [facet] = await SupportRequest.aggregate([
    { $match: match },
    {
      $facet: {
        dailyVolume: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: tz } },
              count: { $sum: 1 },
              resolved: {
                $sum: { $cond: [{ $in: ["$status", ["resolved", "closed"]] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, period: "$_id", count: 1, resolved: 1 } },
        ],
        weeklyVolume: [
          {
            $group: {
              _id: { $dateToString: { format: "%G-W%V", date: "$createdAt", timezone: tz } },
              count: { $sum: 1 },
              resolved: {
                $sum: { $cond: [{ $in: ["$status", ["resolved", "closed"]] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, period: "$_id", count: 1, resolved: 1 } },
        ],
        monthlyVolume: [
          {
            $group: {
              _id: { $dateToString: { format: "%Y-%m", date: "$createdAt", timezone: tz } },
              count: { $sum: 1 },
              resolved: {
                $sum: { $cond: [{ $in: ["$status", ["resolved", "closed"]] }, 1, 0] },
              },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, period: "$_id", count: 1, resolved: 1 } },
        ],
        byDepartment: [
          { $group: { _id: "$department", count: { $sum: 1 } } },
          {
            $lookup: {
              from: "departments",
              localField: "_id",
              foreignField: "_id",
              as: "dept",
            },
          },
          { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              departmentId: "$_id",
              name: { $ifNull: ["$dept.name", "Unknown Department"] },
              count: 1,
            },
          },
          { $sort: { count: -1 } },
        ],
        byService: [
          {
            $group: {
              _id: {
                serviceId: "$serviceId",
                serviceName: {
                  $cond: [
                    { $and: [{ $ne: ["$serviceName", null] }, { $ne: ["$serviceName", ""] }] },
                    "$serviceName",
                    "General Department Request",
                  ],
                },
                department: "$department",
              },
              count: { $sum: 1 },
            },
          },
          {
            $lookup: {
              from: "departments",
              localField: "_id.department",
              foreignField: "_id",
              as: "dept",
            },
          },
          { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
          {
            $project: {
              _id: 0,
              serviceId: "$_id.serviceId",
              name: "$_id.serviceName",
              departmentName: { $ifNull: ["$dept.name", "Department"] },
              count: 1,
            },
          },
          { $sort: { count: -1 } },
          { $limit: 15 },
        ],
        byCategory: [
          { $group: { _id: "$category", count: { $sum: 1 } } },
          { $project: { _id: 0, category: { $ifNull: ["$_id", "other"] }, count: 1 } },
          { $sort: { count: -1 } },
        ],
        byStatus: [
          { $group: { _id: "$status", count: { $sum: 1 } } },
          { $project: { _id: 0, status: "$_id", count: 1 } },
          { $sort: { count: -1 } },
        ],
      },
    },
  ]);

  return (
    facet || {
      dailyVolume: [],
      weeklyVolume: [],
      monthlyVolume: [],
      byDepartment: [],
      byService: [],
      byCategory: [],
      byStatus: [],
    }
  );
};

/**
 * 3. Department & Service Performance, Ageing, Transfers & Availability Trends
 */
export const getPerformanceAnalytics = async (filters) => {
  const match = buildRequestMatch(filters, false);
  const now = new Date();

  const [deptPerf, servicePerf, transferStats] = await Promise.all([
    SupportRequest.aggregate([
      { $match: match },
      {
        $addFields: {
          isPending: { $in: ["$status", ["open", "in-progress", "visit-required"]] },
          ageHours: { $divide: [{ $subtract: [now, "$createdAt"] }, MS_PER_HOUR] },
          resolutionHours: {
            $cond: [
              { $in: ["$status", ["resolved", "closed"]] },
              {
                $divide: [
                  {
                    $max: [
                      0,
                      {
                        $subtract: [
                          { $ifNull: ["$respondedAt", { $ifNull: ["$lastActivityAt", "$updatedAt"] }] },
                          "$createdAt",
                        ],
                      },
                    ],
                  },
                  MS_PER_HOUR,
                ],
              },
              null,
            ],
          },
          transferCount: { $size: { $ifNull: ["$transferHistory", []] } },
        },
      },
      {
        $group: {
          _id: "$department",
          totalRequests: { $sum: 1 },
          pendingRequests: { $sum: { $cond: ["$isPending", 1, 0] } },
          resolvedRequests: { $sum: { $cond: ["$isPending", 0, 1] } },
          avgResolutionHours: { $avg: "$resolutionHours" },
          avgPendingAgeHours: {
            $avg: { $cond: ["$isPending", "$ageHours", null] },
          },
          agedOver72h: {
            $sum: { $cond: [{ $and: ["$isPending", { $gte: ["$ageHours", 72] }] }, 1, 0] },
          },
          agedOver7d: {
            $sum: { $cond: [{ $and: ["$isPending", { $gte: ["$ageHours", 168] }] }, 1, 0] },
          },
          transferredRequests: {
            $sum: { $cond: [{ $gt: ["$transferCount", 0] }, 1, 0] },
          },
          repeatedlyTransferred: {
            $sum: { $cond: [{ $gte: ["$transferCount", 2] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: "departments",
          localField: "_id",
          foreignField: "_id",
          as: "dept",
        },
      },
      { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
      { $sort: { totalRequests: -1 } },
    ]),

    SupportRequest.aggregate([
      { $match: match },
      {
        $addFields: {
          isPending: { $in: ["$status", ["open", "in-progress", "visit-required"]] },
          resolutionHours: {
            $cond: [
              { $in: ["$status", ["resolved", "closed"]] },
              {
                $divide: [
                  {
                    $max: [
                      0,
                      {
                        $subtract: [
                          { $ifNull: ["$respondedAt", { $ifNull: ["$lastActivityAt", "$updatedAt"] }] },
                          "$createdAt",
                        ],
                      },
                    ],
                  },
                  MS_PER_HOUR,
                ],
              },
              null,
            ],
          },
        },
      },
      {
        $group: {
          _id: {
            serviceId: "$serviceId",
            serviceName: {
              $cond: [
                { $and: [{ $ne: ["$serviceName", null] }, { $ne: ["$serviceName", ""] }] },
                "$serviceName",
                "General Department Request",
              ],
            },
            department: "$department",
          },
          totalRequests: { $sum: 1 },
          pendingRequests: { $sum: { $cond: ["$isPending", 1, 0] } },
          avgResolutionHours: { $avg: "$resolutionHours" },
        },
      },
      {
        $lookup: {
          from: "departments",
          localField: "_id.department",
          foreignField: "_id",
          as: "dept",
        },
      },
      { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
      { $sort: { totalRequests: -1 } },
      { $limit: 20 },
    ]),

    SupportRequest.aggregate([
      { $match: match },
      { $unwind: "$transferHistory" },
      {
        $group: {
          _id: {
            from: "$transferHistory.fromDepartmentName",
            to: "$transferHistory.toDepartmentName",
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          fromDepartment: "$_id.from",
          toDepartment: "$_id.to",
          count: 1,
        },
      },
    ]),
  ]);

  // Availability trends from Department.services[].availabilityHistory within date window
  const deptQuery = {
    ...getDemoScopeFilter(filters.isDemo),
    ...(filters.departmentId ? { _id: filters.departmentId } : {}),
    isActive: true,
  };
  const deptDocs = await Department.find(deptQuery).select("name services");

  const availabilityTrends = [];
  for (const dept of deptDocs) {
    for (const svc of dept.services || []) {
      const historyInWindow = (svc.availabilityHistory || []).filter((h) => {
        const ts = new Date(h.changedAt);
        return ts >= filters.startDate && ts <= filters.endDate;
      });
      if (historyInWindow.length === 0) continue;
      const disruptions = historyInWindow.filter((h) =>
        ["temporarily-unavailable", "closed"].includes(h.newStatus)
      ).length;
      availabilityTrends.push({
        departmentId: dept._id.toString(),
        departmentName: dept.name,
        serviceId: svc._id.toString(),
        serviceName: svc.name,
        currentStatus: svc.availability?.status || "not-updated",
        totalChanges: historyInWindow.length,
        disruptions,
      });
    }
  }
  availabilityTrends.sort((a, b) => b.disruptions - a.disruptions || b.totalChanges - a.totalChanges);

  // Transparent bottleneck detection (never flags high volume alone)
  const departments = deptPerf.map((d) => {
    const avgRes = round1(d.avgResolutionHours);
    const avgAge = round1(d.avgPendingAgeHours);
    const pendingRatio = d.totalRequests > 0 ? d.pendingRequests / d.totalRequests : 0;
    const bottleneckReasons = [];
    if (d.agedOver7d > 0) {
      bottleneckReasons.push(`${d.agedOver7d} pending request(s) aged over 7 days`);
    }
    if (avgRes !== null && avgRes >= 48 && d.pendingRequests >= 3) {
      bottleneckReasons.push(`average resolution time (${avgRes}h) exceeds 48h with active backlog`);
    }
    if (d.pendingRequests >= 5 && pendingRatio >= 0.6) {
      bottleneckReasons.push(`${Math.round(pendingRatio * 100)}% of period requests remain pending`);
    }

    return {
      departmentId: d._id?.toString() || "",
      departmentName: d.dept?.name || "Unknown Department",
      totalRequests: d.totalRequests,
      pendingRequests: d.pendingRequests,
      resolvedRequests: d.resolvedRequests,
      avgResolutionHours: avgRes,
      avgPendingAgeHours: avgAge,
      agedOver72h: d.agedOver72h,
      agedOver7d: d.agedOver7d,
      transferredRequests: d.transferredRequests,
      repeatedlyTransferred: d.repeatedlyTransferred,
      isPotentialBottleneck: bottleneckReasons.length > 0,
      bottleneckReasons,
    };
  });

  const services = servicePerf.map((s) => ({
    serviceId: s._id.serviceId ? s._id.serviceId.toString() : null,
    serviceName: s._id.serviceName,
    departmentName: s.dept?.name || "Department",
    totalRequests: s.totalRequests,
    pendingRequests: s.pendingRequests,
    avgResolutionHours: round1(s.avgResolutionHours),
  }));

  const totalTransfers = transferStats.reduce((acc, item) => acc + item.count, 0);
  const repeatedlyTransferredTotal = departments.reduce(
    (acc, d) => acc + d.repeatedlyTransferred,
    0
  );

  return {
    departments,
    services,
    transfers: {
      totalTransfers,
      repeatedlyTransferredCount: repeatedlyTransferredTotal,
      topTransferPairs: transferStats,
    },
    availabilityTrends,
  };
};

/**
 * 4. Queue Intelligence (Clearly separates Live Queue state vs Historical Ticket analytics)
 */
export const getQueueIntelligence = async (filters) => {
  const queueQuery = {
    ...getDemoScopeFilter(filters.isDemo),
    ...(filters.departmentId ? { department: filters.departmentId } : {}),
  };
  const queues = await Queue.find(queueQuery).populate("department", "name isActive");
  const queueIds = queues.map((q) => q._id);
  const queueDeptMap = new Map(
    queues.map((q) => [q._id.toString(), q.department?.name || "Department"])
  );

  if (queueIds.length === 0) {
    return {
      live: { totalActiveWaiting: 0, totalCurrentlyServing: 0, queues: [] },
      historical: {
        totalTickets: 0,
        completedTickets: 0,
        noShowTickets: 0,
        avgWaitMinutes: null,
        peakHours: [],
        departmentActivity: [],
        dailyTrends: [],
        estimatedWaitAccuracy: {
          available: false,
          note: "No queue records exist for the selected scope.",
        },
      },
    };
  }

  const [liveCounts, historicalFacet] = await Promise.all([
    Ticket.aggregate([
      {
        $match: {
          queue: { $in: queueIds },
          status: { $in: ["waiting", "serving", "hold"] },
        },
      },
      {
        $group: {
          _id: "$queue",
          waiting: { $sum: { $cond: [{ $eq: ["$status", "waiting"] }, 1, 0] } },
          serving: { $sum: { $cond: [{ $eq: ["$status", "serving"] }, 1, 0] } },
          onHold: { $sum: { $cond: [{ $eq: ["$status", "hold"] }, 1, 0] } },
        },
      },
    ]),

    Ticket.aggregate([
      {
        $match: {
          queue: { $in: queueIds },
          createdAt: { $gte: filters.startDate, $lte: filters.endDate },
        },
      },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalTickets: { $sum: 1 },
                completedTickets: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                noShowTickets: {
                  $sum: { $cond: [{ $eq: ["$status", "no-show"] }, 1, 0] },
                },
                avgWaitMs: {
                  $avg: {
                    $cond: [
                      { $ne: ["$calledAt", null] },
                      { $max: [0, { $subtract: ["$calledAt", "$createdAt"] }] },
                      null,
                    ],
                  },
                },
                measuredWaitCount: {
                  $sum: { $cond: [{ $ne: ["$calledAt", null] }, 1, 0] },
                },
              },
            },
          ],
          peakHours: [
            {
              $group: {
                _id: {
                  $hour: { date: "$createdAt", timezone: filters.timezone },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, hour: "$_id", count: 1 } },
          ],
          byQueue: [
            {
              $group: {
                _id: "$queue",
                totalTickets: { $sum: 1 },
                completedTickets: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                noShowTickets: {
                  $sum: { $cond: [{ $eq: ["$status", "no-show"] }, 1, 0] },
                },
                avgWaitMs: {
                  $avg: {
                    $cond: [
                      { $ne: ["$calledAt", null] },
                      { $max: [0, { $subtract: ["$calledAt", "$createdAt"] }] },
                      null,
                    ],
                  },
                },
              },
            },
            { $sort: { totalTickets: -1 } },
          ],
          dailyTrends: [
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: "%Y-%m-%d",
                    date: "$createdAt",
                    timezone: filters.timezone,
                  },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
            { $project: { _id: 0, period: "$_id", count: 1 } },
          ],
        },
      },
    ]),
  ]);

  const liveMap = new Map(liveCounts.map((c) => [c._id.toString(), c]));
  const liveQueues = queues.map((q) => {
    const counts = liveMap.get(q._id.toString()) || { waiting: 0, serving: 0, onHold: 0 };
    return {
      queueId: q._id.toString(),
      departmentName: q.department?.name || "Department",
      isOpen: q.isOpen,
      isPaused: q.isPaused,
      waiting: counts.waiting,
      serving: counts.serving,
      onHold: counts.onHold,
      averageServiceTime: q.averageServiceTime || 5,
    };
  });

  const hist = historicalFacet?.[0] || {};
  const summary = hist.summary?.[0] || {
    totalTickets: 0,
    completedTickets: 0,
    noShowTickets: 0,
    avgWaitMs: null,
    measuredWaitCount: 0,
  };

  return {
    live: {
      totalActiveWaiting: liveQueues.reduce((s, q) => s + q.waiting, 0),
      totalCurrentlyServing: liveQueues.reduce((s, q) => s + q.serving, 0),
      queues: liveQueues,
    },
    historical: {
      totalTickets: summary.totalTickets,
      completedTickets: summary.completedTickets,
      noShowTickets: summary.noShowTickets,
      avgWaitMinutes:
        typeof summary.avgWaitMs === "number"
          ? round1(summary.avgWaitMs / 60000)
          : null,
      measuredWaitSamples: summary.measuredWaitCount || 0,
      peakHours: (hist.peakHours || []).map((h) => ({
        hour: h.hour,
        label: `${h.hour === 0 ? 12 : h.hour > 12 ? h.hour - 12 : h.hour}${h.hour >= 12 ? " PM" : " AM"}`,
        count: h.count,
      })),
      departmentActivity: (hist.byQueue || []).map((row) => ({
        departmentName: queueDeptMap.get(row._id.toString()) || "Department",
        totalTickets: row.totalTickets,
        completedTickets: row.completedTickets,
        noShowTickets: row.noShowTickets,
        avgWaitMinutes:
          typeof row.avgWaitMs === "number" ? round1(row.avgWaitMs / 60000) : null,
      })),
      dailyTrends: hist.dailyTrends || [],
      estimatedWaitAccuracy: {
        available: false,
        note: "Predicted wait-time snapshots at ticket creation are not stored in the current Ticket schema; actual measured wait times (calledAt - createdAt) are reported above where recorded.",
      },
    },
  };
};

/**
 * 5. Staff Workload Intelligence (Strictly role & department scoped, no PII)
 */
export const getStaffWorkload = async (filters) => {
  const staffQuery = { role: "staff", ...getDemoScopeFilter(filters.isDemo) };
  if (filters.departmentId) staffQuery.department = filters.departmentId;

  const staffUsers = await User.find(staffQuery)
    .select("_id fullName department")
    .populate("department", "name");

  const match = buildRequestMatch(filters, false);

  const [resolvedByStaff, responsesByStaff, deptPending] = await Promise.all([
    SupportRequest.aggregate([
      { $match: { ...match, resolvedBy: { $ne: null } } },
      {
        $group: {
          _id: "$resolvedBy",
          completedRequests: {
            $sum: { $cond: [{ $in: ["$status", ["resolved", "closed"]] }, 1, 0] },
          },
          activeHandled: {
            $sum: { $cond: [{ $in: ["$status", ["in-progress", "visit-required"]] }, 1, 0] },
          },
          avgHandlingMs: {
            $avg: {
              $cond: [
                { $in: ["$status", ["resolved", "closed"]] },
                {
                  $max: [
                    0,
                    {
                      $subtract: [
                        { $ifNull: ["$respondedAt", { $ifNull: ["$lastActivityAt", "$updatedAt"] }] },
                        "$createdAt",
                      ],
                    },
                  ],
                },
                null,
              ],
            },
          },
        },
      },
    ]),

    SupportRequest.aggregate([
      { $match: match },
      { $unwind: "$responses" },
      { $group: { _id: "$responses.staff", responseCount: { $sum: 1 } } },
    ]),

    SupportRequest.aggregate([
      {
        $match: {
          ...getDemoScopeFilter(filters.isDemo),
          ...(filters.departmentId ? { department: filters.departmentId } : {}),
          status: { $in: ["open", "in-progress", "visit-required"] },
        },
      },
      { $group: { _id: "$department", pendingCount: { $sum: 1 } } },
    ]),
  ]);

  const resolvedMap = new Map(resolvedByStaff.map((r) => [r._id.toString(), r]));
  const respMap = new Map(responsesByStaff.map((r) => [r._id.toString(), r.responseCount]));
  const pendingMap = new Map(deptPending.map((p) => [p._id.toString(), p.pendingCount]));

  const staffMetrics = staffUsers.map((u) => {
    const id = u._id.toString();
    const deptId = u.department?._id?.toString() || "";
    const r = resolvedMap.get(id);
    return {
      staffId: id,
      staffName: u.fullName || "Department Staff",
      departmentId: deptId,
      departmentName: u.department?.name || "Unassigned",
      completedRequests: r?.completedRequests || 0,
      activeHandled: r?.activeHandled || 0,
      responsesAdded: respMap.get(id) || 0,
      departmentPendingBacklog: deptId ? pendingMap.get(deptId) || 0 : 0,
      avgHandlingHours:
        typeof r?.avgHandlingMs === "number" ? round1(r.avgHandlingMs / MS_PER_HOUR) : null,
    };
  });

  staffMetrics.sort(
    (a, b) =>
      b.completedRequests + b.responsesAdded - (a.completedRequests + a.responsesAdded)
  );

  // Transparent workload imbalance check (only when >= 2 staff have activity)
  const activeLoads = staffMetrics.map((s) => s.completedRequests + s.activeHandled);
  let imbalance = {
    detected: false,
    note: "Workload comparisons should be interpreted alongside differing roles, shifts, and request complexity.",
  };

  if (staffMetrics.length >= 2) {
    const maxLoad = Math.max(...activeLoads);
    const minLoad = Math.min(...activeLoads);
    const totalLoad = activeLoads.reduce((a, b) => a + b, 0);
    if (totalLoad >= 6 && maxLoad >= Math.max(4, minLoad * 2.5)) {
      imbalance = {
        detected: true,
        maxHandled: maxLoad,
        minHandled: minLoad,
        note: `Handled request volume ranges from ${minLoad} to ${maxLoad} across ${staffMetrics.length} staff members. Review schedules and request types before rebalancing.`,
      };
    }
  }

  return {
    staff: staffMetrics,
    imbalance,
  };
};

/**
 * 6. Predictive Demand Insights (Explainable Moving Average + Day-of-Week Seasonality)
 * Strict minimum-data guard: never fabricates forecasts when historical data is insufficient.
 */
export const getPredictiveForecasts = async (filters) => {
  const lookbackDays = 56; // 8 weeks of historical observations
  const now = new Date();
  const windowStart = new Date(now.getTime() - lookbackDays * MS_PER_DAY);

  const baseMatch = {
    ...getDemoScopeFilter(filters.isDemo),
    createdAt: { $gte: windowStart, $lte: now },
  };
  if (filters.departmentId) baseMatch.department = filters.departmentId;
  if (filters.serviceId) baseMatch.serviceId = filters.serviceId;
  if (filters.category) baseMatch.category = filters.category;

  const [dailyRows, topServices] = await Promise.all([
    SupportRequest.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: {
            date: {
              $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: filters.timezone },
            },
            dow: { $dayOfWeek: { date: "$createdAt", timezone: filters.timezone } }, // 1=Sun..7=Sat
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.date": 1 } },
    ]),

    SupportRequest.aggregate([
      { $match: baseMatch },
      {
        $group: {
          _id: {
            serviceName: {
              $cond: [
                { $and: [{ $ne: ["$serviceName", null] }, { $ne: ["$serviceName", ""] }] },
                "$serviceName",
                "General Department Request",
              ],
            },
            department: "$department",
          },
          total: { $sum: 1 },
          recent14d: {
            $sum: {
              $cond: [
                { $gte: ["$createdAt", new Date(now.getTime() - 14 * MS_PER_DAY)] },
                1,
                0,
              ],
            },
          },
          prior14d: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $lt: ["$createdAt", new Date(now.getTime() - 14 * MS_PER_DAY)] },
                    { $gte: ["$createdAt", new Date(now.getTime() - 28 * MS_PER_DAY)] },
                  ],
                },
                1,
                0,
              ],
            },
          },
        },
      },
      { $match: { total: { $gte: 5 } } },
      {
        $lookup: {
          from: "departments",
          localField: "_id.department",
          foreignField: "_id",
          as: "dept",
        },
      },
      { $unwind: { path: "$dept", preserveNullAndEmptyArrays: true } },
      { $sort: { total: -1 } },
      { $limit: 5 },
    ]),
  ]);

  const activeDays = dailyRows.length;
  const totalObserved = dailyRows.reduce((sum, r) => sum + r.count, 0);

  if (activeDays < 7 || totalObserved < 10) {
    return {
      available: false,
      forecastPeriod: "Next 7 days",
      historicalWindow: `Last ${lookbackDays} days (${activeDays} active day(s), ${totalObserved} request(s))`,
      method: "7-day moving average with day-of-week seasonality",
      confidence: "insufficient",
      limitations:
        "At least 7 active historical days and 10 recorded service requests are required before generating demand forecasts. Actual recorded data is displayed in the overview charts.",
      dailyForecast: [],
      serviceForecasts: [],
    };
  }

  const overallDailyAvg = totalObserved / activeDays;
  const recentRows = dailyRows.slice(-7);
  const recentMovingAvg =
    recentRows.reduce((s, r) => s + r.count, 0) / Math.max(1, recentRows.length);

  // Day-of-week multipliers bounded to [0.6, 1.5] to avoid extreme spikes
  const dowTotals = new Map();
  const dowCounts = new Map();
  for (const r of dailyRows) {
    const dow = r._id.dow;
    dowTotals.set(dow, (dowTotals.get(dow) || 0) + r.count);
    dowCounts.set(dow, (dowCounts.get(dow) || 0) + 1);
  }

  const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const dailyForecast = [];
  let next7Total = 0;

  for (let i = 1; i <= 7; i += 1) {
    const futureDate = new Date(now.getTime() + i * MS_PER_DAY);
    const mongoDow = futureDate.getDay() + 1; // 1=Sun..7=Sat
    const dowAvg = dowCounts.has(mongoDow)
      ? dowTotals.get(mongoDow) / dowCounts.get(mongoDow)
      : overallDailyAvg;
    const rawFactor = overallDailyAvg > 0 ? dowAvg / overallDailyAvg : 1;
    const boundedFactor = Math.min(1.5, Math.max(0.6, rawFactor));
    const predicted = Math.max(0, Math.round(recentMovingAvg * boundedFactor));
    next7Total += predicted;

    dailyForecast.push({
      date: futureDate.toISOString().slice(0, 10),
      dayLabel: DAY_NAMES[futureDate.getDay()],
      estimatedRequests: predicted,
      isForecast: true,
    });
  }

  const confidence =
    activeDays >= 28 && totalObserved >= 60
      ? "high"
      : activeDays >= 14 && totalObserved >= 25
      ? "medium"
      : "low";

  const demandCategory =
    recentMovingAvg >= overallDailyAvg * 1.2
      ? "Elevated"
      : recentMovingAvg <= overallDailyAvg * 0.8
      ? "Low"
      : "Moderate";

  const serviceForecasts = topServices.map((s) => {
    const weeklyBase = round1((s.recent14d || s.total / 4) / 2) || 1;
    const trendRatio =
      s.prior14d > 0 ? round2((s.recent14d - s.prior14d) / s.prior14d) : null;
    const trendLabel =
      trendRatio !== null && trendRatio >= 0.2
        ? "Increasing"
        : trendRatio !== null && trendRatio <= -0.2
        ? "Decreasing"
        : "Stable";

    return {
      serviceName: s._id.serviceName,
      departmentName: s.dept?.name || "Department",
      estimatedNext7Days: Math.max(1, Math.round(weeklyBase)),
      trend: trendLabel,
      historicalSamples: s.total,
    };
  });

  return {
    available: true,
    forecastPeriod: "Next 7 days",
    historicalWindow: `Last ${lookbackDays} days (${activeDays} active days, ${totalObserved} requests)`,
    method: "7-day moving average weighted by day-of-week demand pattern",
    confidence,
    demandCategory,
    estimatedNext7DaysTotal: next7Total,
    limitations:
      "Estimates are directional only and do not account for sudden academic calendar events, exam schedules, or campus holidays.",
    dailyForecast,
    serviceForecasts,
  };
};

/**
 * 7. Smart Operational Recommendations (Explainable threshold rules; strictly advisory)
 */
export const buildOperationalRecommendations = ({
  performance,
  queues,
  workload,
  forecasts,
}) => {
  const recommendations = [];

  // Rule 1: Aged pending backlog in any department
  for (const dept of performance.departments || []) {
    if (dept.isPotentialBottleneck) {
      recommendations.push({
        id: `backlog-${dept.departmentId}`,
        title: `Backlog attention needed in ${dept.departmentName}`,
        observation: `${dept.departmentName} has ${dept.pendingRequests} pending request(s) (${dept.bottleneckReasons.join("; ")}).`,
        supportingMetric: `${dept.pendingRequests} pending · ${dept.agedOver72h} aged >72h`,
        departmentName: dept.departmentName,
        serviceName: null,
        suggestedAction:
          "Review aged open requests and consider temporarily allocating additional review time or clarifying document prerequisites.",
        severity: dept.agedOver7d > 0 ? "high" : "medium",
        basis: "current",
      });
    }
  }

  // Rule 2: Frequent cross-department transfers (>= 3 in window)
  for (const pair of performance.transfers?.topTransferPairs || []) {
    if (pair.count >= 3) {
      recommendations.push({
        id: `transfer-${pair.fromDepartment}-${pair.toDepartment}`,
        title: `Frequent transfers: ${pair.fromDepartment} → ${pair.toDepartment}`,
        observation: `${pair.count} requests were transferred from ${pair.fromDepartment} to ${pair.toDepartment} in the selected period.`,
        supportingMetric: `${pair.count} transfers`,
        departmentName: pair.fromDepartment,
        serviceName: null,
        suggestedAction:
          "Update service descriptions and keywords in the Campus Service Directory to improve upfront routing accuracy.",
        severity: "medium",
        basis: "historical",
      });
    }
  }

  // Rule 3: Repeated service availability disruptions (>= 2)
  for (const trend of (performance.availabilityTrends || []).slice(0, 3)) {
    if (trend.disruptions >= 2) {
      recommendations.push({
        id: `avail-${trend.serviceId}`,
        title: `Frequent unavailability on ${trend.serviceName}`,
        observation: `${trend.serviceName} (${trend.departmentName}) was marked unavailable or closed ${trend.disruptions} times during this period.`,
        supportingMetric: `${trend.disruptions} disruption(s) / ${trend.totalChanges} status changes`,
        departmentName: trend.departmentName,
        serviceName: trend.serviceName,
        suggestedAction:
          "Review configured operating hours and break periods so students see accurate schedules ahead of visiting.",
        severity: "medium",
        basis: "historical",
      });
    }
  }

  // Rule 4: Peak queue hour concentration (>= 25% of tickets in one hour & >= 8 tickets)
  const totalQueueTickets = queues.historical?.totalTickets || 0;
  if (totalQueueTickets >= 8 && queues.historical?.peakHours?.length > 0) {
    const peak = [...queues.historical.peakHours].sort((a, b) => b.count - a.count)[0];
    const share = Math.round((peak.count / totalQueueTickets) * 100);
    if (share >= 25) {
      recommendations.push({
        id: `peak-hour-${peak.hour}`,
        title: `Peak queue concentration around ${peak.label}`,
        observation: `${share}% of queue tickets (${peak.count} of ${totalQueueTickets}) arrived during the ${peak.label} hour.`,
        supportingMetric: `${peak.count} tickets (${share}%) at ${peak.label}`,
        departmentName: "Campus Queues",
        serviceName: null,
        suggestedAction:
          "Encourage students to book appointments or submit digital service requests ahead of this peak hour.",
        severity: "info",
        basis: "historical",
      });
    }
  }

  // Rule 5: Staff workload imbalance
  if (workload.imbalance?.detected) {
    recommendations.push({
      id: "staff-workload-imbalance",
      title: "Review staff request workload distribution",
      observation: workload.imbalance.note,
      supportingMetric: `Range: ${workload.imbalance.minHandled}–${workload.imbalance.maxHandled} handled`,
      departmentName: "Staff Operations",
      serviceName: null,
      suggestedAction:
        "Review shift schedules and request types with department leads to confirm whether workload balancing is needed.",
      severity: "medium",
      basis: "historical",
    });
  }

  // Rule 6: Elevated demand forecast
  if (forecasts.available && forecasts.demandCategory === "Elevated") {
    recommendations.push({
      id: "elevated-demand-forecast",
      title: "Elevated request demand projected for the next 7 days",
      observation: `Recent 7-day request velocity is above the historical daily baseline (estimated ~${forecasts.estimatedNext7DaysTotal} requests next week).`,
      supportingMetric: `Est. ${forecasts.estimatedNext7DaysTotal} requests (${forecasts.confidence} confidence)`,
      departmentName: "Campus Operations",
      serviceName: null,
      suggestedAction:
        "Monitor incoming request queues and keep service availability statuses updated during busy hours.",
      severity: "info",
      basis: "historical",
    });
  }

  return recommendations;
};

/**
 * CSV Formula-Injection Safe Escaping & Multi-Section Report Builder (Zero Student PII)
 */
const csvEscape = (value) => {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const buildIntelligenceCsv = ({
  overview,
  performance,
  queues,
  recommendations,
}) => {
  const lines = [];
  lines.push("KIET CampusFlow — Service Intelligence Report");
  lines.push(`Period,${csvEscape(overview.period.label)}`);
  lines.push(`Window Start,${csvEscape(overview.period.startDate)}`);
  lines.push(`Window End,${csvEscape(overview.period.endDate)}`);
  lines.push(`Timezone,${csvEscape(overview.period.timezone)}`);
  lines.push("");

  lines.push("SECTION 1: EXECUTIVE SUMMARY");
  lines.push("Metric,Value");
  const m = overview.metrics;
  lines.push(`Total Service Requests,${m.totalRequests}`);
  lines.push(`Open Requests,${m.openRequests}`);
  lines.push(`In-Progress Requests,${m.inProgressRequests}`);
  lines.push(`Visit-Required Requests,${m.visitRequiredRequests}`);
  lines.push(`Resolved Requests,${m.resolvedRequests}`);
  lines.push(`Closed Requests,${m.closedRequests}`);
  lines.push(`Resolution Rate (%),${m.resolutionRate ?? "Unavailable"}`);
  lines.push(`Average Resolution Time (Hours),${m.avgResolutionHours ?? "Unavailable"}`);
  lines.push("");

  lines.push("SECTION 2: DEPARTMENT PERFORMANCE");
  lines.push("Department,Total Requests,Pending,Resolved,Avg Resolution (Hours),Aged >72h,Transferred,Potential Bottleneck");
  for (const d of performance.departments || []) {
    lines.push(
      [
        d.departmentName,
        d.totalRequests,
        d.pendingRequests,
        d.resolvedRequests,
        d.avgResolutionHours ?? "Unavailable",
        d.agedOver72h,
        d.transferredRequests,
        d.isPotentialBottleneck ? "Yes" : "No",
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  lines.push("");

  lines.push("SECTION 3: SERVICE DEMAND");
  lines.push("Service,Department,Total Requests,Pending,Avg Resolution (Hours)");
  for (const s of performance.services || []) {
    lines.push(
      [
        s.serviceName,
        s.departmentName,
        s.totalRequests,
        s.pendingRequests,
        s.avgResolutionHours ?? "Unavailable",
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  lines.push("");

  lines.push("SECTION 4: QUEUE INSIGHTS");
  lines.push("Department,Total Tickets,Completed,No-Show,Avg Wait (Minutes)");
  for (const q of queues.historical?.departmentActivity || []) {
    lines.push(
      [
        q.departmentName,
        q.totalTickets,
        q.completedTickets,
        q.noShowTickets,
        q.avgWaitMinutes ?? "Unavailable",
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  lines.push("");

  lines.push("SECTION 5: OPERATIONAL RECOMMENDATIONS");
  lines.push("Severity,Basis,Department,Title,Supporting Metric,Suggested Action");
  for (const rec of recommendations || []) {
    lines.push(
      [
        rec.severity,
        rec.basis,
        rec.departmentName || "",
        rec.title,
        rec.supportingMetric,
        rec.suggestedAction,
      ]
        .map(csvEscape)
        .join(",")
    );
  }

  return lines.join("\r\n");
};
