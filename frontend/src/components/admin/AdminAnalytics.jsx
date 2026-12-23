import { useEffect, useState } from "react";
import { motion as Motion } from "framer-motion";
import { getAnalytics, getPredictiveStaffing } from "../../services/admin";
import { socket } from "../../services/socket";
import {
  Clock,
  TrendingUp,
  Users,
  CheckCircle2,
  AlertTriangle,
  Award,
  PieChart as PieChartIcon,
  Ticket,
  UserX,
  Activity,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  PieChart,
  Pie,
  Legend,
  AreaChart,
  Area,
} from "recharts";
import { Card, CardHeader, StatCard, Badge, CardSkeleton, EmptyState } from "../ui";
import { staggerContainer } from "../../lib/motion";

const CHART_COLORS = [
  "#02324D",
  "#F36621",
  "#0A4668",
  "#059669",
  "#D97706",
  "#0284C7",
  "#64748B",
];

const AdminAnalytics = () => {
  const [data, setData] = useState(null);
  const [staffingAlerts, setStaffingAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
    fetchStaffingAlerts();
    socket.emit("join_admin");
    const onRefresh = () => {
      fetchData();
      fetchStaffingAlerts();
    };
    socket.on("update_analytics", onRefresh);
    return () => socket.off("update_analytics", onRefresh);
  }, []);

  const fetchStaffingAlerts = async () => {
    try {
      const res = await getPredictiveStaffing();
      setStaffingAlerts(res.alerts || []);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchData = async () => {
    try {
      const analytics = await getAnalytics();
      setData(analytics);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <CardSkeleton lines={5} />
          <CardSkeleton lines={5} />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load analytics"
        description="Could not retrieve analytics from the server. Please refresh to try again."
        actionLabel="Retry"
        onAction={fetchData}
      />
    );
  }

  const stats = data.overallStats || {
    total: 0,
    waiting: 0,
    serving: 0,
    completed: 0,
    noShow: 0,
  };

  const hourlyData = Array.from({ length: 24 }).map((_, hour) => {
    const found = data.peakHours?.find((h) => h._id === hour);
    return { hour: `${hour}:00`, count: found ? found.count : 0 };
  });

  const deptData =
    data.deptVolume?.map((d) => ({ name: d._id, value: d.count })) || [];

  const staffPerf = data.staffPerformance || [];

  return (
    <div className="space-y-6 pb-8">
      {/* PREDICTIVE STAFFING ALERTS */}
      {staffingAlerts.length > 0 && (
        <Card className="p-5 border-[var(--status-warning-border)] bg-[var(--status-warning-bg)]">
          <div className="flex items-center gap-2 text-[var(--status-warning)] mb-4">
            <AlertTriangle size={18} />
            <h3 className="text-xs font-bold uppercase tracking-wider">
              Historical Peak-Hour Staffing Alerts
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {staffingAlerts.map((alert, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-color)] p-4"
              >
                <div className="flex justify-between items-center mb-2">
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {alert.day} · {alert.hour}:00
                  </span>
                  <Badge tone={alert.severity === "High" ? "danger" : "warning"}>
                    {alert.severity}
                  </Badge>
                </div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  ~{alert.predictedVolume} Expected Tickets
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  {alert.recommendation}
                </p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* KPI STRIP */}
      <Motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4"
      >
        <StatCard label="Today Total" value={stats.total} icon={Ticket} tone="navy" />
        <StatCard label="Waiting" value={stats.waiting} icon={Users} tone="warning" />
        <StatCard label="Serving" value={stats.serving} icon={Activity} tone="orange" />
        <StatCard label="Completed" value={stats.completed} icon={CheckCircle2} tone="success" />
        <StatCard label="No-Shows" value={stats.noShow} icon={UserX} tone="danger" />
        <StatCard
          label="Avg Wait / Svc"
          value={`${Math.round(data.avgMetrics?.avgWait || 0)}m`}
          subtext={`Service ~${Math.round(data.avgMetrics?.avgService || 0)}m`}
          icon={Clock}
          tone="info"
        />
      </Motion.div>

      {/* CHARTS ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="overflow-hidden">
          <CardHeader
            title="Hourly Ticket Traffic"
            description="Distribution of ticket creation across 24 hours"
            action={<TrendingUp size={17} className="text-[#F36621]" />}
          />
          <div className="p-5 h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyData}>
                <defs>
                  <linearGradient id="cfOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F36621" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#F36621" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="hour" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--chart-tooltip-bg)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    color: "var(--chart-tooltip-text)",
                    fontSize: "12px",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#F36621"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#cfOrangeGrad)"
                  name="Tickets"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader
            title="Department Volume Distribution"
            description="Share of total tickets across active campus departments"
            action={<PieChartIcon size={17} className="text-[#02324D] dark:text-sky-300" />}
          />
          <div className="p-5 h-[300px]">
            {deptData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[var(--text-secondary)]">
                No department volume data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptData}
                    cx="50%"
                    cy="50%"
                    innerRadius={62}
                    outerRadius={96}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {deptData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--chart-tooltip-bg)",
                      border: "1px solid var(--border-color)",
                      borderRadius: "10px",
                      color: "var(--chart-tooltip-text)",
                      fontSize: "12px",
                    }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: "12px" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* STAFF PERFORMANCE */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Staff Resolution Efficiency"
          description="Completed tickets and average service resolution duration per staff member"
        />
        <div className="p-5 h-[300px]">
          {staffPerf.length === 0 ? (
            <div className="h-full flex items-center justify-center text-sm text-[var(--text-secondary)]">
              No completed staff service records yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={staffPerf.map((s) => ({
                  name: s._id,
                  tickets: s.ticketsServed,
                  time: Math.round(s.avgResolutionTime || 0),
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} />
                <YAxis axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--chart-tooltip-bg)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "10px",
                    color: "var(--chart-tooltip-text)",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="tickets" fill="#02324D" radius={[6, 6, 0, 0]} name="Tickets Served" />
                <Bar dataKey="time" fill="#F36621" radius={[6, 6, 0, 0]} name="Avg Time (min)" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      {/* STAFF HIGHLIGHTS */}
      {staffPerf.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="overflow-hidden">
            <CardHeader
              title="Top Ticket Volume"
              action={<Award size={16} className="text-[#F36621]" />}
            />
            <div className="divide-y divide-[var(--border-color)]">
              {[...staffPerf]
                .sort((a, b) => b.ticketsServed - a.ticketsServed)
                .slice(0, 5)
                .map((s, i) => (
                  <div
                    key={s._id}
                    className="px-6 py-3.5 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#02324D]/10 dark:bg-sky-400/15 text-[#02324D] dark:text-sky-300 text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">{s._id}</span>
                    </div>
                    <Badge tone="success">{s.ticketsServed} tickets</Badge>
                  </div>
                ))}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Fastest Average Resolution"
              action={<Clock size={16} className="text-[#02324D] dark:text-sky-300" />}
            />
            <div className="divide-y divide-[var(--border-color)]">
              {[...staffPerf]
                .filter((s) => s.ticketsServed > 0)
                .sort((a, b) => a.avgResolutionTime - b.avgResolutionTime)
                .slice(0, 5)
                .map((s, i) => (
                  <div
                    key={s._id}
                    className="px-6 py-3.5 flex items-center justify-between text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-[#F36621]/12 text-[#F36621] text-xs font-bold flex items-center justify-center">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-[var(--text-primary)]">{s._id}</span>
                    </div>
                    <Badge tone="navy">~{Math.round(s.avgResolutionTime || 0)} min/ticket</Badge>
                  </div>
                ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};

export default AdminAnalytics;
