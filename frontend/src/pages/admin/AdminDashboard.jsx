import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import {
  createDepartment,
  getDepartments,
  getStaffUsers,
  assignStaffToDepartment,
  updateDepartment,
  deleteDepartment,
  getAuditLogs,
  getStaffLoadBalancing,
} from "../../services/admin";
import api from "../../services/api";
import {
  LayoutDashboard,
  Users,
  MessageSquare,
  Plus,
  UserPlus,
  BarChart3,
  Edit2,
  Trash2,
  ShieldCheck,
  Clock,
  User,
  Scale,
  ArrowRight,
  AlertCircle,
  RotateCcw,
  CheckCircle2,
  Search,
  Building2,
  Compass,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import DashboardSidebar from "../../components/DashboardSidebar";
import AdminAnalytics from "../../components/admin/AdminAnalytics";
import ServiceManager from "../../components/services/ServiceManager";
import ServiceIntelligenceDashboard from "../../components/intelligence/ServiceIntelligenceDashboard";
import DemoControlsCard from "../../components/admin/DemoControlsCard";
import {
  Button,
  Badge,
  Card,
  CardHeader,
  StatCard,
  Modal,
  ConfirmDialog,
  EmptyState,
  PageHeader,
} from "../../components/ui";
import { tabTransition, staggerContainer } from "../../lib/motion";

export default function AdminDashboard() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(
    () => location.state?.tab || "overview"
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [editingDept, setEditingDept] = useState(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDescription] = useState("");
  const [deletingDept, setDeletingDept] = useState(null);

  const [departments, setDepartments] = useState([]);
  const [staff, setStaff] = useState([]);

  const [selectedStaff, setSelectedStaff] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");

  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loadBalancing, setLoadBalancing] = useState({
    departmentLoad: [],
    suggestions: [],
  });

  useEffect(() => {
    fetchDepartments();
    fetchStaff();
    fetchFeedback();
    fetchAuditLogs();
    fetchLoadBalancing();
  }, []);

  useEffect(() => {
    const handleFlowBotTab = (e) => {
      const targetTab = e?.detail?.tab;
      if (targetTab) setActiveTab(targetTab);
    };
    window.addEventListener("campusflow-admin-navigate", handleFlowBotTab);
    return () => window.removeEventListener("campusflow-admin-navigate", handleFlowBotTab);
  }, []);

  const fetchLoadBalancing = async () => {
    try {
      setLoadBalancing(await getStaffLoadBalancing());
    } catch {
      console.error("Failed to load load balancing data");
    }
  };

  const fetchAuditLogs = async () => {
    try {
      setAuditLogs(await getAuditLogs());
    } catch {
      console.error("Failed to load audit logs");
    }
  };

  const fetchDepartments = async () => {
    try {
      setDepartments(await getDepartments());
    } catch {
      toast.error("Failed to load departments");
    }
  };

  const fetchStaff = async () => {
    try {
      setStaff(await getStaffUsers());
    } catch {
      toast.error("Failed to load staff");
    }
  };

  const fetchFeedback = async () => {
    try {
      const res = await api.get("/admin/feedback");
      setFeedback(res.data || []);
    } catch (err) {
      console.error("Feedback fetch failed", err);
    }
  };

  const handleCreateDepartment = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.error("Department name is required.");
    try {
      setLoading(true);
      const data = await createDepartment({ name, description });
      toast.success(data.message || "Department created.");
      setName("");
      setDescription("");
      fetchDepartments();
      fetchAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || "Error creating department");
    } finally {
      setLoading(false);
    }
  };

  const handleAssignStaff = async (e) => {
    e.preventDefault();
    if (!selectedStaff || !selectedDepartment) {
      return toast.error("Please select both a staff member and a department.");
    }
    try {
      setLoading(true);
      const data = await assignStaffToDepartment({
        staffId: selectedStaff,
        departmentId: selectedDepartment,
      });
      toast.success(data.message || "Staff assigned.");
      setSelectedStaff("");
      setSelectedDepartment("");
      fetchDepartments();
      fetchStaff();
      fetchAuditLogs();
    } catch (err) {
      toast.error(err.response?.data?.message || "Assignment failed");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateDepartment = async (e) => {
    e.preventDefault();
    if (!editName.trim() || !editingDept) return;
    try {
      setLoading(true);
      await updateDepartment(editingDept._id, {
        name: editName,
        description: editDesc,
      });
      toast.success("Department updated.");
      setEditingDept(null);
      fetchDepartments();
      fetchAuditLogs();
    } catch {
      toast.error("Update failed");
    } finally {
      setLoading(false);
    }
  };

  const confirmDeleteDepartment = async () => {
    if (!deletingDept) return;
    try {
      setLoading(true);
      await deleteDepartment(deletingDept._id);
      toast.success("Department deleted.");
      setDeletingDept(null);
      fetchDepartments();
      fetchStaff();
      fetchAuditLogs();
    } catch {
      toast.error("Delete failed");
    } finally {
      setLoading(false);
    }
  };

  const startEditing = (dept) => {
    setEditingDept(dept);
    setEditName(dept.name);
    setEditDescription(dept.description || "");
  };

  const filteredDepartments = departments.filter((dept) =>
    dept.name.toLowerCase().includes(search.toLowerCase())
  );

  const tabs = [
    { id: "overview", label: "Departments", icon: LayoutDashboard },
    { id: "services", label: "Service Directory", icon: Compass },
    { id: "intelligence", label: "Service Intelligence", icon: Sparkles },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "staff", label: "Staff Roster", icon: Users },
    { id: "balancing", label: "Load Balancing", icon: Scale },
    { id: "feedback", label: "Feedback", icon: MessageSquare },
    { id: "audit", label: "Audit Logs", icon: ShieldCheck },
    { id: "profile", label: "My Profile", icon: User },
  ];

  const assignedStaffCount = staff.filter((s) => Boolean(s.department)).length;

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)]">
      <DashboardSidebar
        title="Admin Control Centre"
        subtitle="KIET Deemed to be University"
        tabs={tabs}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="flex-1 md:ml-64 p-5 sm:p-8 pt-22 md:pt-8">
        <div className="max-w-6xl mx-auto">
          <AnimatePresence mode="wait">
            <Motion.div
              key={activeTab}
              variants={tabTransition}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {/* ==================== TAB: SERVICE DIRECTORY ==================== */}
              {activeTab === "services" && (
                <div data-tour="admin-services">
                  <ServiceManager mode="admin" departments={departments} />
                </div>
              )}

              {/* ==================== TAB: SERVICE INTELLIGENCE ==================== */}
              {activeTab === "intelligence" && (
                <div data-tour="admin-intelligence">
                  <ServiceIntelligenceDashboard
                    mode="admin"
                    departments={departments}
                  />
                </div>
              )}

              {/* ==================== TAB: ANALYTICS ==================== */}
              {activeTab === "analytics" && (
                <div>
                  <PageHeader
                    eyebrow="KIET CampusFlow · Administration"
                    title="Campus Service Analytics"
                    description="Live operational counters, hourly demand curves, department share, and staff resolution metrics."
                  />
                  <AdminAnalytics />
                </div>
              )}

              {/* ==================== TAB: DEPARTMENTS ==================== */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* ENTERPRISE ADMIN CONTROL BANNER */}
                  <section
                    data-tour="admin-command"
                    className="relative overflow-hidden rounded-3xl bg-[#01263A] text-white p-6 sm:p-7 shadow-[var(--shadow-lg)]"
                  >
                    <div className="cf-ambient-mesh absolute inset-0 pointer-events-none" aria-hidden="true" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-[#FF8A4C]">
                          KIET CampusFlow · Enterprise Control Centre
                        </p>
                        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                          Departments &amp; Campus Operations
                        </h1>
                        <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                          Manage active university departments, automated service queues, staff rosters, and institutional service intelligence.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setActiveTab("intelligence")}
                        >
                          <Sparkles size={14} /> Service Intelligence
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setActiveTab("services")}
                          className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                        >
                          <Compass size={14} /> Service Directory
                        </Button>
                        <div className="relative w-full sm:w-56">
                          <Search
                            size={14}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-white/55 pointer-events-none"
                          />
                          <input
                            type="text"
                            placeholder="Search departments…"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full h-9 pl-8 pr-3 rounded-lg bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#F36621]"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  {/* QUICK SUMMARY STATS */}
                  <Motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-2 lg:grid-cols-4 gap-4"
                  >
                    <StatCard
                      label="Departments"
                      value={departments.length}
                      icon={Building2}
                      tone="navy"
                    />
                    <StatCard
                      label="Staff Accounts"
                      value={staff.length}
                      subtext={`${assignedStaffCount} assigned`}
                      icon={Users}
                      tone="orange"
                    />
                    <StatCard
                      label="Feedback Entries"
                      value={feedback.length}
                      icon={MessageSquare}
                      tone="info"
                    />
                    <StatCard
                      label="Audit Events"
                      value={auditLogs.length}
                      icon={ShieldCheck}
                      tone="success"
                    />
                  </Motion.div>

                  {/* CREATE DEPARTMENT */}
                  <Card className="p-6">
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <Plus size={17} className="text-[#F36621]" /> Create New Department
                    </h3>
                    <form
                      onSubmit={handleCreateDepartment}
                      className="grid grid-cols-1 md:grid-cols-12 gap-3"
                    >
                      <input
                        placeholder="Department name (e.g. Registrar Office)"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="cf-input md:col-span-4"
                        required
                      />
                      <input
                        placeholder="Short description (optional)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        className="cf-input md:col-span-5"
                      />
                      <Button
                        type="submit"
                        variant="primary"
                        loading={loading}
                        className="md:col-span-3"
                      >
                        Create Department
                      </Button>
                    </form>
                  </Card>

                  {/* DEPARTMENTS GRID */}
                  {filteredDepartments.length === 0 ? (
                    <EmptyState
                      icon={Building2}
                      title="No departments found"
                      description="Create a department above or adjust your search filter."
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredDepartments.map((dept) => (
                        <Card key={dept._id} interactive className="p-5 flex flex-col">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                              {dept.name}
                            </h3>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => startEditing(dept)}
                                aria-label={`Edit ${dept.name}`}
                                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[#02324D] dark:hover:text-sky-300 hover:bg-[var(--surface-hover)] cursor-pointer"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingDept(dept)}
                                aria-label={`Delete ${dept.name}`}
                                className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] cursor-pointer"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 text-xs text-[var(--text-secondary)] flex-1 min-h-[36px]">
                            {dept.description || "No description provided."}
                          </p>
                          <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between text-xs">
                            <Badge tone="navy">
                              {dept.staff?.length || 0} Staff Assigned
                            </Badge>
                            <span className="font-mono text-[var(--text-tertiary)]">
                              #{dept._id.slice(-6)}
                            </span>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TAB: STAFF ROSTER ==================== */}
              {activeTab === "staff" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Workforce"
                    title="Staff Assignment & Roster"
                    description="Assign registered staff members to campus departments."
                  />

                  <Card className="p-6 max-w-2xl">
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                      <UserPlus size={17} className="text-[#F36621]" /> Assign Staff to Department
                    </h3>
                    <form onSubmit={handleAssignStaff} className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                            Staff Member
                          </label>
                          <select
                            value={selectedStaff}
                            onChange={(e) => setSelectedStaff(e.target.value)}
                            className="cf-input"
                            required
                          >
                            <option value="">Choose a staff user…</option>
                            {staff.map((s) => (
                              <option key={s._id} value={s._id}>
                                {s.fullName} ({s.email})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                            Department
                          </label>
                          <select
                            value={selectedDepartment}
                            onChange={(e) => setSelectedDepartment(e.target.value)}
                            className="cf-input"
                            required
                          >
                            <option value="">Choose a department…</option>
                            {departments.map((d) => (
                              <option key={d._id} value={d._id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <Button type="submit" variant="primary" loading={loading}>
                        Assign Staff
                      </Button>
                    </form>
                  </Card>

                  <Card className="overflow-hidden">
                    <CardHeader title="Current Staff Roster" />
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Staff Member</th>
                            <th>Email</th>
                            <th>Assigned Department</th>
                          </tr>
                        </thead>
                        <tbody>
                          {staff.length === 0 ? (
                            <tr>
                              <td
                                colSpan={3}
                                className="text-center py-8 text-[var(--text-secondary)]"
                              >
                                No staff users registered yet.
                              </td>
                            </tr>
                          ) : (
                            staff.map((s) => (
                              <tr key={s._id}>
                                <td className="font-semibold">{s.fullName}</td>
                                <td className="text-[var(--text-secondary)]">{s.email}</td>
                                <td>
                                  {s.department?.name ? (
                                    <Badge tone="navy">{s.department.name}</Badge>
                                  ) : (
                                    <Badge tone="neutral">Unassigned</Badge>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {/* ==================== TAB: LOAD BALANCING ==================== */}
              {activeTab === "balancing" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Resource Optimization"
                    title="Staff Load Balancing"
                    description="Real-time department congestion scores and re-allocation suggestions."
                    actions={
                      <Button variant="secondary" size="sm" onClick={fetchLoadBalancing}>
                        <RotateCcw size={14} /> Refresh
                      </Button>
                    }
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card className="overflow-hidden">
                      <CardHeader
                        title="Re-allocation Recommendations"
                        action={<AlertCircle size={16} className="text-[#F36621]" />}
                      />
                      <div className="p-5 space-y-3">
                        {loadBalancing.suggestions.length === 0 ? (
                          <div className="py-10 text-center">
                            <CheckCircle2
                              size={28}
                              className="text-[var(--status-success)] mx-auto mb-2"
                            />
                            <p className="font-semibold text-sm text-[var(--text-primary)]">
                              Departments are balanced
                            </p>
                            <p className="text-xs text-[var(--text-secondary)] mt-1">
                              No staff re-allocation is currently recommended.
                            </p>
                          </div>
                        ) : (
                          loadBalancing.suggestions.map((s, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-4 space-y-2.5"
                            >
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-[var(--text-primary)]">{s.from}</span>
                                <ArrowRight size={14} className="text-[#F36621]" />
                                <span className="text-[var(--text-primary)]">{s.to}</span>
                              </div>
                              <p className="text-xs text-[var(--text-secondary)]">
                                {s.reason}
                              </p>
                              <Badge tone="orange">{s.action}</Badge>
                            </div>
                          ))
                        )}
                      </div>
                    </Card>

                    <Card className="overflow-hidden">
                      <CardHeader title="Department Load Metrics" />
                      <div className="overflow-x-auto">
                        <table className="cf-table">
                          <thead>
                            <tr>
                              <th>Department</th>
                              <th>Waiting</th>
                              <th>Staff</th>
                              <th>Score</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {loadBalancing.departmentLoad.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="text-center py-8 text-[var(--text-secondary)]"
                                >
                                  No active department load data.
                                </td>
                              </tr>
                            ) : (
                              loadBalancing.departmentLoad.map((d) => (
                                <tr key={d.departmentId}>
                                  <td className="font-semibold">{d.departmentName}</td>
                                  <td>{d.waitingCount}</td>
                                  <td>{d.staffCount}</td>
                                  <td className="font-mono">{d.loadScore}</td>
                                  <td>
                                    <Badge
                                      tone={
                                        d.status === "congested"
                                          ? "danger"
                                          : d.status === "quiet"
                                          ? "success"
                                          : "info"
                                      }
                                      className="capitalize"
                                    >
                                      {d.status}
                                    </Badge>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {/* ==================== TAB: FEEDBACK ==================== */}
              {activeTab === "feedback" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Service Quality"
                    title="Student Feedback"
                    description="Post-service ratings, comments, and sentiment classification."
                  />

                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Ticket</th>
                            <th>Department</th>
                            <th>Sentiment</th>
                            <th>Comment</th>
                            <th>Submitted</th>
                          </tr>
                        </thead>
                        <tbody>
                          {feedback.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="text-center py-10 text-[var(--text-secondary)]"
                              >
                                No student feedback submitted yet.
                              </td>
                            </tr>
                          ) : (
                            feedback.map((f) => (
                              <tr key={f._id}>
                                <td className="font-semibold">{f.ticketNumber}</td>
                                <td>{f.department}</td>
                                <td>
                                  <Badge
                                    tone={
                                      f.sentiment === "positive"
                                        ? "success"
                                        : f.sentiment === "negative"
                                        ? "danger"
                                        : "info"
                                    }
                                    className="capitalize"
                                  >
                                    {f.sentiment || "neutral"}
                                  </Badge>
                                </td>
                                <td
                                  className="max-w-xs truncate text-[var(--text-secondary)]"
                                  title={f.comment}
                                >
                                  {f.comment || "—"}
                                </td>
                                <td className="text-xs text-[var(--text-secondary)]">
                                  {new Date(f.submittedAt).toLocaleDateString()}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {/* ==================== TAB: AUDIT LOGS ==================== */}
              {activeTab === "audit" && (
                <div data-tour="admin-audit" className="space-y-6">
                  <PageHeader
                    eyebrow="Governance"
                    title="Administrative Audit Logs"
                    description="Chronological log of department creation, updates, deletions, and staff assignments."
                  />

                  <DemoControlsCard
                    onChanged={() => {
                      fetchDepartments();
                      fetchStaff();
                      fetchAuditLogs();
                      fetchLoadBalancing();
                    }}
                  />

                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Action</th>
                            <th>Performed By</th>
                            <th>Details</th>
                            <th>Timestamp</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditLogs.length === 0 ? (
                            <tr>
                              <td
                                colSpan={4}
                                className="text-center py-10 text-[var(--text-secondary)]"
                              >
                                No audit logs recorded yet.
                              </td>
                            </tr>
                          ) : (
                            auditLogs.map((log) => (
                              <tr key={log._id}>
                                <td>
                                  <Badge
                                    tone={
                                      log.action.includes("DELETE")
                                        ? "danger"
                                        : log.action.includes("CREATE")
                                        ? "success"
                                        : "navy"
                                    }
                                  >
                                    {log.action}
                                  </Badge>
                                </td>
                                <td className="font-semibold">
                                  {log.performedBy?.fullName || "System"}
                                </td>
                                <td className="text-[var(--text-secondary)]">
                                  {log.details}
                                </td>
                                <td className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Clock size={12} />
                                    {new Date(log.createdAt).toLocaleString()}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
            </Motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* EDIT DEPARTMENT MODAL */}
      <Modal
        open={Boolean(editingDept)}
        onClose={() => setEditingDept(null)}
        title="Edit Department"
        description="Update the department display name or service description."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdateDepartment} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Department Name
            </label>
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
              className="cf-input"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Description
            </label>
            <textarea
              value={editDesc}
              onChange={(e) => setEditDescription(e.target.value)}
              rows={3}
              className="cf-input resize-none"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setEditingDept(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION DIALOG */}
      <ConfirmDialog
        open={Boolean(deletingDept)}
        onClose={() => setDeletingDept(null)}
        onConfirm={confirmDeleteDepartment}
        title={`Delete "${deletingDept?.name}"?`}
        description="This permanently removes the department and its active queue, and unassigns any staff currently linked to it."
        confirmLabel="Delete Department"
        loading={loading}
      />
    </div>
  );
}
