import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Download,
  RefreshCcw,
  TrendingUp,
  Clock,
  CheckCircle2,
  Inbox,
  Activity,
  Sparkles,
  Users,
  ArrowRightLeft,
  Info,
  Building2,
  Printer,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../services/api";
import {
  getIntelligenceSummary,
  exportIntelligenceCsv,
} from "../../services/intelligence";
import {
  Button,
  Badge,
  Card,
  CardHeader,
  StatCard,
  PageHeader,
  EmptyState,
  ErrorState,
  CardSkeleton,
} from "../ui";

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--chart-tooltip-bg)",
  borderColor: "var(--border-color)",
  borderRadius: "12px",
  color: "var(--chart-tooltip-text)",
  fontSize: "12px",
  boxShadow: "var(--shadow-md)",
};
import { CATEGORY_LABELS, REQUEST_STATUS_META } from "../../lib/supportConstants";

const DATE_PRESETS = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "90d", label: "90D" },
  { id: "custom", label: "Custom" },
];

const SEVERITY_TONE = {
  high: "danger",
  medium: "warning",
  info: "info",
};

export default function ServiceIntelligenceDashboard({
  mode = "admin",
  departments = [],
  staffDepartment = null,
}) {
  const [range, setRange] = useState("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [departmentId, setDepartmentId] = useState("all");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [volumeGranularity, setVolumeGranularity] = useState("daily");

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [briefing, setBriefing] = useState(null);
  const [briefingLoading, setBriefingLoading] = useState(false);

  const handleGenerateBriefing = async () => {
    try {
      setBriefingLoading(true);
      const params = { range };
      if (range === "custom" && startDate && endDate) {
        params.startDate = startDate;
        params.endDate = endDate;
      }
      if (mode === "admin" && departmentId !== "all") params.departmentId = departmentId;
      if (status !== "all") params.status = status;
      if (category !== "all") params.category = category;

      const endpoint =
        mode === "admin"
          ? "/admin/intelligence/ai-briefing"
          : "/staff/intelligence/ai-briefing";
      const res = await api.post(endpoint, {}, { params, timeout: 20000 });
      setBriefing(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Unable to generate AI Executive Briefing.");
    } finally {
      setBriefingLoading(false);
    }
  };

  const buildQueryParams = useCallback(() => {
    const params = { range, status, category };
    if (mode === "admin" && departmentId !== "all") {
      params.departmentId = departmentId;
    }
    if (range === "custom") {
      params.startDate = startDate;
      params.endDate = endDate;
    }
    return params;
  }, [range, startDate, endDate, departmentId, status, category, mode]);

  const loadIntelligence = useCallback(async () => {
    if (range === "custom" && (!startDate || !endDate)) {
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await getIntelligenceSummary(mode, buildQueryParams());
      setData(res);
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Unable to load Service Intelligence data.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [mode, range, startDate, endDate, buildQueryParams]);

  useEffect(() => {
    loadIntelligence();
  }, [loadIntelligence]);

  const handleExport = async () => {
    try {
      setExporting(true);
      await exportIntelligenceCsv(mode, buildQueryParams());
      toast.success("Service Intelligence CSV exported.");
    } catch {
      toast.error("Unable to export CSV report.");
    } finally {
      setExporting(false);
    }
  };

  const overview = data?.overview;
  const metrics = overview?.metrics;
  const comparisons = overview?.comparisons;
  const requests = data?.requests;
  const performance = data?.performance;
  const queues = data?.queues;
  const workload = data?.workload;
  const forecasts = data?.forecasts;
  const recommendations = data?.recommendations || [];

  const volumeSeries =
    volumeGranularity === "weekly"
      ? requests?.weeklyVolume || []
      : volumeGranularity === "monthly"
      ? requests?.monthlyVolume || []
      : requests?.dailyVolume || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={
          mode === "admin"
            ? "KIET CampusFlow · Service Intelligence"
            : `KIET CampusFlow · ${staffDepartment?.name || "Department"} Intelligence`
        }
        title={
          mode === "admin"
            ? "Campus Service Intelligence"
            : "Department Service Intelligence"
        }
        description={
          mode === "admin"
            ? "Real-time and historical operational analytics, demand forecasts, queue insights, and actionable recommendations across KIET departments."
            : "Department-scoped request volume, resolution trends, queue performance, and operational insights."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={loadIntelligence}
              loading={loading}
            >
              <RefreshCcw size={14} /> Refresh
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => window.print()}
            >
              <Printer size={14} /> Print / PDF
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={handleExport}
              loading={exporting}
            >
              <Download size={14} /> Export CSV
            </Button>
          </div>
        }
      />

      {/* FEATURE 4: AI EXECUTIVE BRIEFING CARD */}
      <section className="relative overflow-hidden rounded-2xl bg-[#01263A] text-white p-5 sm:p-6 shadow-[var(--shadow-md)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#FF8A4C] flex items-center gap-1.5">
              <Sparkles size={13} /> KIET FlowBot · AI Executive Briefing
            </p>
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white">
              {briefing?.headline || "Turn Live Campus Metrics Into an Executive Summary"}
            </h3>
            {!briefing && (
              <p className="text-xs text-white/75">
                Analyze current MongoDB request volumes, resolution times, bottlenecks, and 7-day forecasts in one click.
              </p>
            )}
          </div>
          <Button
            size="sm"
            variant="primary"
            onClick={handleGenerateBriefing}
            loading={briefingLoading}
            className="shrink-0"
          >
            <Sparkles size={14} />
            {briefing ? "Regenerate Briefing" : "Generate AI Briefing"}
          </Button>
        </div>

        {briefing && (
          <div className="mt-4 pt-4 border-t border-white/12 space-y-3">
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs text-white/88">
              {(briefing.bullets || []).map((b, idx) => (
                <li
                  key={idx}
                  className="rounded-xl bg-white/8 border border-white/10 px-3.5 py-2.5 leading-relaxed"
                >
                  {b}
                </li>
              ))}
            </ul>
            {briefing.topPriority && (
              <div className="rounded-xl bg-[#F36621]/20 border border-[#F36621]/45 px-4 py-2.5 text-xs text-white flex items-start gap-2">
                <Sparkles size={14} className="text-[#FF8A4C] shrink-0 mt-0.5" />
                <span>
                  <strong>Recommended Priority:</strong> {briefing.topPriority}
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* FILTER BAR */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1.5">
              Time Window (Asia/Kolkata)
            </p>
            <div className="inline-flex rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-0.5">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setRange(p.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    range === p.id
                      ? "bg-[#02324D] text-white"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {range === "custom" && (
            <>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="cf-input !min-h-9 !py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="cf-input !min-h-9 !py-1.5 text-xs"
                />
              </div>
            </>
          )}

          {mode === "admin" && (
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1">
                Department
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
              >
                <option value="all">All Departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="open">Open</option>
              <option value="in-progress">In Progress</option>
              <option value="visit-required">Visit Required</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-tertiary)] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
            >
              <option value="all">All Categories</option>
              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      {/* ERROR STATE */}
      {error && (
        <ErrorState
          title="Unable to load Service Intelligence"
          description={error}
          onRetry={loadIntelligence}
        />
      )}

      {/* LOADING SKELETONS */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : data ? (
        <>
          {/* SECTION A: EXECUTIVE OVERVIEW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Service Requests"
              value={metrics?.totalRequests ?? 0}
              icon={Inbox}
              tone="navy"
              hint={
                comparisons?.totalRequestsPct !== null &&
                comparisons?.totalRequestsPct !== undefined
                  ? `${comparisons.totalRequestsPct >= 0 ? "+" : ""}${comparisons.totalRequestsPct}% vs prior period`
                  : overview?.period?.label
              }
            />
            <StatCard
              label="Active / Pending"
              value={
                (metrics?.openRequests || 0) +
                (metrics?.inProgressRequests || 0) +
                (metrics?.visitRequiredRequests || 0)
              }
              icon={Activity}
              tone="orange"
              hint={`${metrics?.openRequests || 0} open · ${metrics?.inProgressRequests || 0} in-progress · ${metrics?.visitRequiredRequests || 0} visit`}
            />
            <StatCard
              label="Resolution Rate"
              value={
                metrics?.resolutionRate !== null &&
                metrics?.resolutionRate !== undefined
                  ? `${metrics.resolutionRate}%`
                  : "Unavailable"
              }
              icon={CheckCircle2}
              tone="success"
              hint={`${(metrics?.resolvedRequests || 0) + (metrics?.closedRequests || 0)} resolved or closed`}
            />
            <StatCard
              label="Avg Resolution Time"
              value={
                metrics?.avgResolutionHours !== null &&
                metrics?.avgResolutionHours !== undefined
                  ? `${metrics.avgResolutionHours}h`
                  : "Unavailable"
              }
              icon={Clock}
              tone="info"
              hint={
                overview?.comparisonPeriod?.available
                  ? "Measured on resolved/closed requests"
                  : "No prior period baseline"
              }
            />
          </div>

          {/* SECTION B: REQUEST DEMAND ANALYTICS */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 overflow-hidden">
              <CardHeader
                title="Request Volume Trend"
                description={`Submitted vs. resolved requests (${overview?.period?.label})`}
                action={
                  <div className="inline-flex rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-0.5 text-xs">
                    {["daily", "weekly", "monthly"].map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => setVolumeGranularity(g)}
                        className={`px-2.5 py-1 rounded-md capitalize font-semibold cursor-pointer ${
                          volumeGranularity === g
                            ? "bg-[#F36621] text-white"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                }
              />
              <div className="p-5 h-72">
                {volumeSeries.length === 0 ? (
                  <EmptyState
                    icon={Inbox}
                    title="No request volume in this window"
                    description="Adjust the date range or filters to inspect historical trends."
                  />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={volumeSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                      <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <Area
                        type="monotone"
                        dataKey="count"
                        name="Submitted"
                        stroke="#02324D"
                        fill="#02324D"
                        fillOpacity={0.14}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="resolved"
                        name="Resolved"
                        stroke="#F36621"
                        fill="#F36621"
                        fillOpacity={0.16}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader
                title="Status & Category Mix"
                description="Breakdown of recorded requests"
              />
              <div className="p-5 space-y-5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] mb-2.5">
                    By Status
                  </p>
                  {(requests?.byStatus || []).length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No status records.</p>
                  ) : (
                    <div className="space-y-2">
                      {requests.byStatus.map((row) => {
                        const meta =
                          REQUEST_STATUS_META[row.status] || REQUEST_STATUS_META.open;
                        const pct =
                          metrics?.totalRequests > 0
                            ? Math.round((row.count / metrics.totalRequests) * 100)
                            : 0;
                        return (
                          <div key={row.status} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <Badge tone={meta.tone}>{meta.label}</Badge>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {row.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                              <div
                                className="h-full bg-[#02324D] dark:bg-[#F36621] rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)] mb-2.5">
                    By Category
                  </p>
                  {(requests?.byCategory || []).length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">No category records.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {requests.byCategory.map((c) => (
                        <span
                          key={c.category}
                          className="text-xs px-2.5 py-1 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-color)] text-[var(--text-primary)]"
                        >
                          {CATEGORY_LABELS[c.category] || c.category}:{" "}
                          <strong>{c.count}</strong>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* SECTION C: DEPARTMENT & SERVICE PERFORMANCE + TRANSFERS */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Department Performance & Bottleneck Signals"
              description="Bottlenecks are flagged by pending backlog age and resolution time — never by high volume alone."
              action={
                performance?.transfers?.totalTransfers > 0 ? (
                  <Badge tone="orange">
                    <ArrowRightLeft size={12} className="mr-1" />
                    {performance.transfers.totalTransfers} Transfer(s)
                  </Badge>
                ) : null
              }
            />
            {(performance?.departments || []).length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Building2}
                  title="No department performance data"
                  description="Service request records for the selected filters will appear here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="cf-table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Total</th>
                      <th>Pending</th>
                      <th>Avg Resolution</th>
                      <th>Aged &gt;72h</th>
                      <th>Transfers</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {performance.departments.map((d) => (
                      <tr key={d.departmentId || d.departmentName}>
                        <td className="font-semibold">{d.departmentName}</td>
                        <td>{d.totalRequests}</td>
                        <td>{d.pendingRequests}</td>
                        <td>
                          {d.avgResolutionHours !== null
                            ? `${d.avgResolutionHours}h`
                            : "Unavailable"}
                        </td>
                        <td>{d.agedOver72h}</td>
                        <td>
                          {d.transferredRequests}
                          {d.repeatedlyTransferred > 0 && (
                            <span className="ml-1.5 text-[11px] text-amber-600 font-semibold">
                              ({d.repeatedlyTransferred} repeat)
                            </span>
                          )}
                        </td>
                        <td>
                          {d.isPotentialBottleneck ? (
                            <Badge tone="warning" title={d.bottleneckReasons.join("; ")}>
                              Review Backlog
                            </Badge>
                          ) : (
                            <Badge tone="success">Healthy</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* SECTION D: QUEUE INTELLIGENCE (LIVE VS HISTORICAL) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="overflow-hidden">
              <CardHeader
                title="Live Queue Snapshot"
                description="Real-time active queue state (distinct from historical period metrics)"
                action={
                  <Badge tone="success">
                    {queues?.live?.totalActiveWaiting || 0} waiting ·{" "}
                    {queues?.live?.totalCurrentlyServing || 0} serving
                  </Badge>
                }
              />
              <div className="p-5 space-y-2.5">
                {(queues?.live?.queues || []).length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No active queues configured for this scope.
                  </p>
                ) : (
                  queues.live.queues.map((q) => (
                    <div
                      key={q.queueId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] px-4 py-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {q.departmentName}
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)]">
                          Avg service time: ~{q.averageServiceTime} min
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={q.isOpen ? (q.isPaused ? "warning" : "success") : "neutral"}>
                          {q.isOpen ? (q.isPaused ? "Paused" : "Open") : "Closed"}
                        </Badge>
                        <span className="font-mono font-bold text-[var(--text-primary)]">
                          {q.waiting} waiting
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader
                title="Historical Queue Peak Hours"
                description={
                  queues?.historical?.avgWaitMinutes !== null &&
                  queues?.historical?.avgWaitMinutes !== undefined
                    ? `${queues.historical.totalTickets} tickets · Avg measured wait ${queues.historical.avgWaitMinutes} min`
                    : `${queues?.historical?.totalTickets || 0} tickets in selected period`
                }
              />
              <div className="p-5 space-y-3">
                <div className="h-48">
                  {(queues?.historical?.peakHours || []).length === 0 ? (
                    <EmptyState
                      icon={Clock}
                      title="No historical queue tickets"
                      description="Peak-hour charts will populate once queue tickets are recorded in this window."
                    />
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={queues.historical.peakHours}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                        <Bar dataKey="count" name="Tickets" fill="#F36621" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
                {queues?.historical?.estimatedWaitAccuracy &&
                  !queues.historical.estimatedWaitAccuracy.available && (
                    <div className="flex items-start gap-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-color)] p-2.5 text-[11px] text-[var(--text-secondary)]">
                      <Info size={13} className="shrink-0 mt-0.5 text-[#02324D] dark:text-sky-300" />
                      <span>{queues.historical.estimatedWaitAccuracy.note}</span>
                    </div>
                  )}
              </div>
            </Card>
          </div>

          {/* SECTION E: PREDICTIVE DEMAND INSIGHTS */}
          <Card className="overflow-hidden">
            <CardHeader
              title="Predictive Demand Insights (Directional Forecast)"
              description={
                forecasts?.available
                  ? `${forecasts.method} · Window: ${forecasts.historicalWindow}`
                  : "Forecasts require sufficient recorded history and are never fabricated."
              }
              action={
                forecasts?.available ? (
                  <Badge
                    tone={
                      forecasts.confidence === "high"
                        ? "success"
                        : forecasts.confidence === "medium"
                        ? "orange"
                        : "neutral"
                    }
                  >
                    <Sparkles size={12} className="mr-1" />
                    {forecasts.demandCategory} Demand · {forecasts.confidence} confidence
                  </Badge>
                ) : (
                  <Badge tone="neutral">Insufficient History</Badge>
                )
              }
            />
            <div className="p-5 space-y-4">
              {!forecasts?.available ? (
                <div className="rounded-xl border border-dashed border-[var(--border-color)] p-5 text-xs text-[var(--text-secondary)] flex items-start gap-3">
                  <TrendingUp size={18} className="text-[#F36621] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-[var(--text-primary)]">
                      Forecast unavailable — insufficient historical data
                    </p>
                    <p>{forecasts?.limitations}</p>
                    <p className="text-[11px] text-[var(--text-tertiary)]">
                      Observed window: {forecasts?.historicalWindow}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                    <div className="lg:col-span-2 h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={forecasts.dailyForecast}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                          <XAxis dataKey="dayLabel" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                          <Bar
                            dataKey="estimatedRequests"
                            name="Forecasted Requests"
                            fill="#02324D"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                          Estimated Next 7 Days
                        </p>
                        <p className="font-display text-2xl font-bold text-[var(--text-primary)] mt-1">
                          ~{forecasts.estimatedNext7DaysTotal} requests
                        </p>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                          Forecast data only — not guaranteed.
                        </p>
                      </div>
                      {(forecasts.serviceForecasts || []).length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                            Top Projected Services
                          </p>
                          {forecasts.serviceForecasts.map((sf, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-xs py-1 border-b border-[var(--border-color)] last:border-none"
                            >
                              <span className="truncate pr-2 font-medium text-[var(--text-primary)]">
                                {sf.serviceName}
                              </span>
                              <span className="shrink-0 text-[var(--text-secondary)]">
                                ~{sf.estimatedNext7Days}/wk ({sf.trend})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-[var(--text-tertiary)]">
                    Limitation: {forecasts.limitations}
                  </p>
                </>
              )}
            </div>
          </Card>

          {/* SECTION F: STAFF WORKLOAD & SMART RECOMMENDATIONS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="overflow-hidden">
              <CardHeader
                title="Staff Workload Distribution"
                description="Advisory overview; consider differing shifts and request complexity"
                action={
                  workload?.imbalance?.detected ? (
                    <Badge tone="warning">Imbalance Flagged</Badge>
                  ) : null
                }
              />
              {(workload?.staff || []).length === 0 ? (
                <div className="p-6">
                  <EmptyState
                    icon={Users}
                    title="No staff records in scope"
                    description="Assigned staff activity will appear here."
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="cf-table">
                    <thead>
                      <tr>
                        <th>Staff</th>
                        <th>Department</th>
                        <th>Completed</th>
                        <th>Responses</th>
                        <th>Avg Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {workload.staff.map((s) => (
                        <tr key={s.staffId}>
                          <td className="font-semibold">{s.staffName}</td>
                          <td className="text-xs text-[var(--text-secondary)]">
                            {s.departmentName}
                          </td>
                          <td>{s.completedRequests}</td>
                          <td>{s.responsesAdded}</td>
                          <td>
                            {s.avgHandlingHours !== null
                              ? `${s.avgHandlingHours}h`
                              : "Unavailable"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="overflow-hidden">
              <CardHeader
                title={`Operational Recommendations (${recommendations.length})`}
                description="Advisory insights derived from live thresholds and recorded history"
              />
              <div className="p-5 space-y-3">
                {recommendations.length === 0 ? (
                  <EmptyState
                    icon={CheckCircle2}
                    title="No operational alerts"
                    description="All monitored backlog, transfer, availability, and queue thresholds are within normal bounds."
                  />
                ) : (
                  recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] p-4 space-y-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--text-primary)]">
                          {rec.title}
                        </p>
                        <div className="flex items-center gap-1.5">
                          <Badge tone={SEVERITY_TONE[rec.severity] || "info"}>
                            {rec.severity}
                          </Badge>
                          <Badge tone="neutral">{rec.basis}</Badge>
                        </div>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {rec.observation}
                      </p>
                      <p className="text-[11px] font-semibold text-[#02324D] dark:text-sky-300">
                        Metric: {rec.supportingMetric}
                      </p>
                      <p className="text-xs text-[var(--text-primary)] pt-0.5">
                        <strong>Suggested action:</strong> {rec.suggestedAction}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
