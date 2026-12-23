import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import {
  getStaffProfile,
  callNextTicket,
  completeTicket,
  togglePauseQueue,
  increaseQueueLimit,
  getQueueStats,
  getPendingEmergencies,
  markNoShow,
  sendBroadcast,
} from "../../services/staff";
import { startVideoCall } from "../../services/calls";
import api from "../../services/api";
import { socket } from "../../services/socket";
import DashboardSidebar from "../../components/DashboardSidebar";
import {
  getDepartmentSupportRequests,
  getSupportRequestById,
  updateSupportRequest,
  transferSupportRequest,
} from "../../services/support";
import RequestDetailDrawer from "../../components/support/RequestDetailDrawer";
import ServiceManager from "../../components/services/ServiceManager";
import ServiceIntelligenceDashboard from "../../components/intelligence/ServiceIntelligenceDashboard";
import {
  CATEGORY_LABELS,
  REQUEST_STATUS_META,
} from "../../lib/supportConstants";
import {
  Activity,
  Settings,
  QrCode,
  Megaphone,
  User,
  Users,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Flame,
  ArrowRight,
  HelpCircle,
  Video,
  Pause,
  Play,
  FileText,
  Send,
  ArrowRightLeft,
  Coffee,
  ExternalLink,
  Search,
  MessageSquare,
  ArrowUpRight,
  Compass,
  BarChart3,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  Button,
  Badge,
  Card,
  CardHeader,
  StatCard,
  EmptyState,
  PageHeader,
} from "../../components/ui";
import { tabTransition, staggerContainer } from "../../lib/motion";

export default function StaffDashboard({ initialTab = "overview" }) {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(
    () => location.state?.tab || initialTab
  );

  const [staff, setStaff] = useState(null);
  const [currentTicket, setCurrentTicket] = useState(null);
  const [increaseBy, setIncreaseBy] = useState("");
  const [broadcastMsg, setBroadcastMsg] = useState("");

  const [qrData, setQrData] = useState(null);
  const [qrLoading, setQrLoading] = useState(false);

  const [completing, setCompleting] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const [emergencyActive, setEmergencyActive] = useState(false);
  const [emergencies, setEmergencies] = useState([]);
  const [allEmergencies, setAllEmergencies] = useState([]);
  const [pendingEmergencies, setPendingEmergencies] = useState(0);

  const [stats, setStats] = useState({
    total: 0,
    served: 0,
    waiting: 0,
    serving: 0,
    onHold: 0,
  });
  const [departments, setDepartments] = useState([]);
  const [selectedDept, setSelectedDept] = useState("");
  const [note, setNote] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [targetPos, setTargetPos] = useState("");
  const [activeTicketData, setActiveTicketData] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const activeTicketRef = useRef(null);
  const [activityFeed, setActivityFeed] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [allTickets, setAllTickets] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [supportRequests, setSupportRequests] = useState([]);
  const [supportSearch, setSupportSearch] = useState("");
  const [supportStatusFilter, setSupportStatusFilter] = useState("all");
  const [supportCategoryFilter, setSupportCategoryFilter] = useState("all");
  const [selectedSupportRequest, setSelectedSupportRequest] = useState(null);
  const [updatingSupport, setUpdatingSupport] = useState(false);
  const selectedSupportRef = useRef(null);
  const joinedRef = useRef(false);

  useEffect(() => {
    selectedSupportRef.current = selectedSupportRequest;
  }, [selectedSupportRequest]);

  useEffect(() => {
    const handleFlowBotTab = (e) => {
      const targetTab = e?.detail?.tab;
      if (targetTab) setActiveTab(targetTab);
    };
    window.addEventListener("campusflow-staff-navigate", handleFlowBotTab);
    return () => window.removeEventListener("campusflow-staff-navigate", handleFlowBotTab);
  }, []);

  useEffect(() => {
    activeTicketRef.current = activeTicketData;
  }, [activeTicketData]);

  const arrivalTimeLeft = useMemo(() => {
    if (!activeTicketData?.calledAt || activeTicketData.status !== "serving") return 0;
    const elapsed = Math.floor(
      (nowMs - new Date(activeTicketData.calledAt).getTime()) / 1000
    );
    return Math.max(0, 300 - elapsed);
  }, [activeTicketData?.calledAt, activeTicketData?.status, nowMs]);

  useEffect(() => {
    if (!activeTicketData?.calledAt || activeTicketData.status !== "serving") return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeTicketData?.calledAt, activeTicketData?.status]);

  const fetchActiveTicketDetails = useCallback(async (ticketId) => {
    try {
      const res = await api.get(`/staff/ticket/${ticketId}`);
      setActiveTicketData(res.data);
    } catch (err) {
      console.error("Fetch ticket details failed:", err);
    }
  }, []);

  const fetchStaff = useCallback(async () => {
    try {
      const data = await getStaffProfile();
      setStaff(data);
      if (data.currentTicketDetails) {
        setCurrentTicket(data.currentTicketDetails.ticketNumber);
        fetchActiveTicketDetails(data.currentTicketDetails._id);
      }
      if (data?._id) socket.emit("join_user", data._id);
      if (!joinedRef.current && data?.department?._id) {
        socket.emit("join_department", data.department._id);
        socket.emit("join_support_department");
        joinedRef.current = true;
      }
      if ("Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch {
      toast.error("Failed to load staff profile");
    }
  }, [fetchActiveTicketDetails]);

  const fetchStats = useCallback(async () => {
    try {
      setStats(await getQueueStats());
    } catch (err) {
      console.error("Fetch stats failed:", err);
    }
  }, []);

  const fetchEmergencyCount = useCallback(async () => {
    try {
      const res = await api.get("/staff/emergency/count");
      setPendingEmergencies(res.data.count);
    } catch (err) {
      console.error("Fetch emergency count failed:", err);
    }
  }, []);

  const fetchEmergencies = useCallback(async () => {
    try {
      setEmergencies(await getPendingEmergencies());
      const historyRes = await api.get("/staff/emergency/history");
      setAllEmergencies(historyRes.data);
    } catch (err) {
      console.error("Fetch emergencies failed:", err);
    }
  }, []);

  const fetchDepartments = useCallback(async () => {
    try {
      const res = await api.get("/staff/transfer-departments");
      setDepartments(res.data);
    } catch (err) {
      console.error("Fetch departments failed:", err);
    }
  }, []);

  const fetchDepartmentTickets = useCallback(async () => {
    try {
      const res = await api.get("/staff/department-tickets");
      setAllTickets(res.data);
    } catch (err) {
      console.error("Fetch department tickets failed:", err);
    }
  }, []);

  const fetchSupportRequests = useCallback(async () => {
    try {
      setSupportRequests(await getDepartmentSupportRequests());
    } catch (err) {
      console.error("Fetch support requests failed:", err);
    }
  }, []);

  const fetchAppointments = useCallback(async () => {
    try {
      const res = await api.get("/appointments/department", {
        params: { date: selectedDate },
      });
      setAppointments(res.data);
    } catch (err) {
      console.error("Fetch appointments failed:", err);
    }
  }, [selectedDate]);

  useEffect(() => {
    const handleAgentSync = (e) => {
      const syncList = e?.detail?.sync || [];
      if (syncList.includes("staff_queue")) {
        fetchStaff();
        fetchStats();
      }
      if (syncList.includes("staff_requests")) {
        fetchSupportRequests();
      }
    };
    window.addEventListener("campusflow-agent-sync", handleAgentSync);
    return () => window.removeEventListener("campusflow-agent-sync", handleAgentSync);
  }, [fetchStaff, fetchStats, fetchSupportRequests]);

  useEffect(() => {
    fetchStaff();
    fetchStats();
    fetchEmergencyCount();
    fetchEmergencies();
    fetchDepartments();
    fetchAppointments();
    fetchDepartmentTickets();
    fetchSupportRequests();

    const onEmergencyRequested = (data) => {
      fetchEmergencyCount();
      fetchEmergencies();
      toast.error(`New emergency request: ${data?.reason || "Action required"}`, {
        duration: 6000,
      });
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("KIET CampusFlow — Emergency Request", {
          body: `Reason: ${data?.reason || "No reason provided"}`,
        });
      }
    };

    const onSupportCreated = (payload) => {
      fetchSupportRequests();
      toast(
        payload?.referenceId
          ? `New service request ${payload.referenceId} received.`
          : "New student service request received."
      );
    };

    const onSupportUpdated = async (payload) => {
      fetchSupportRequests();
      if (
        selectedSupportRef.current &&
        payload?.requestId === selectedSupportRef.current._id
      ) {
        try {
          setSelectedSupportRequest(
            await getSupportRequestById(selectedSupportRef.current._id)
          );
        } catch {
          // Ignore refresh failure
        }
      }
    };

    const onSupportTransferredIn = (payload) => {
      fetchSupportRequests();
      toast.success(
        payload?.referenceId
          ? `Request ${payload.referenceId} transferred into your department.`
          : "A service request was transferred to your department."
      );
    };

    const onSupportTransferredOut = (payload) => {
      fetchSupportRequests();
      if (
        selectedSupportRef.current &&
        payload?.requestId === selectedSupportRef.current._id
      ) {
        setSelectedSupportRequest(null);
      }
    };

    socket.on("emergency_requested", onEmergencyRequested);
    socket.on("support_request_created", onSupportCreated);
    socket.on("support_request_updated", onSupportUpdated);
    socket.on("support_request_transferred_in", onSupportTransferredIn);
    socket.on("support_request_transferred_out", onSupportTransferredOut);
    return () => {
      socket.off("emergency_requested", onEmergencyRequested);
      socket.off("support_request_created", onSupportCreated);
      socket.off("support_request_updated", onSupportUpdated);
      socket.off("support_request_transferred_in", onSupportTransferredIn);
      socket.off("support_request_transferred_out", onSupportTransferredOut);
    };
  }, [
    fetchStaff,
    fetchStats,
    fetchEmergencyCount,
    fetchEmergencies,
    fetchDepartments,
    fetchAppointments,
    fetchDepartmentTickets,
    fetchSupportRequests,
  ]);

  useEffect(() => {
    fetchAppointments();
  }, [selectedDate, fetchAppointments]);

  /* LIVE SOCKET LISTENERS */
  useEffect(() => {
    const addActivity = (msg) => {
      setActivityFeed((prev) =>
        [
          {
            id: Date.now() + Math.random(),
            message: msg,
            time: new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            }),
          },
          ...prev,
        ].slice(0, 12)
      );
    };

    const onTicketCalled = (data) => {
      if (data.servedBy === staff?._id) {
        setCurrentTicket(data.ticketNumber);
        if (data.ticketId) fetchActiveTicketDetails(data.ticketId);
      }
      fetchStats();
      fetchDepartmentTickets();
      addActivity(`Ticket #${data.ticketNumber} called to counter`);
    };

    const onTicketCompleted = (data) => {
      if (data.servedBy === staff?._id) {
        setCurrentTicket(null);
        setActiveTicketData(null);
        setCompleting(false);
      }
      fetchStats();
      fetchDepartmentTickets();
      addActivity(`Ticket #${data?.ticketNumber || "Active"} completed`);
    };

    const onTicketNoShow = (data) => {
      if (data.ticketId === activeTicketRef.current?._id) {
        setCurrentTicket(null);
        setActiveTicketData(null);
      }
      fetchStats();
      fetchDepartmentTickets();
      addActivity(`Ticket #${data.ticketNumber} marked as no-show`);
    };

    const onTicketCancelled = (data) => {
      if (data.ticketNumber === activeTicketRef.current?.ticketNumber) {
        setCurrentTicket(null);
        setActiveTicketData(null);
      }
      fetchStats();
      fetchDepartmentTickets();
      addActivity(`Ticket #${data.ticketNumber} left the queue`);
    };

    const onTicketTransferredOut = (data) => {
      if (data.ticketId === activeTicketRef.current?._id) {
        setCurrentTicket(null);
        setActiveTicketData(null);
      }
      fetchStats();
      fetchDepartmentTickets();
    };

    const onTicketTransferredIn = (data) => {
      fetchStats();
      fetchDepartmentTickets();
      addActivity(`Ticket #${data.ticketNumber} transferred into department`);
    };

    const onEmergencyStarted = (data) => {
      setEmergencyActive(true);
      setCurrentTicket("EMERGENCY");
      fetchDepartmentTickets();
      addActivity(`Emergency started: ${data?.note || "Priority service"}`);
    };

    const onEmergencyEnded = () => {
      setEmergencyActive(false);
      setCurrentTicket(null);
      fetchDepartmentTickets();
      addActivity("Emergency priority resolved");
    };

    const onPauseToggled = (data) => {
      setIsPaused(data.isPaused);
      addActivity(`Queue ${data.isPaused ? "paused" : "resumed"}`);
    };

    const onHoldToggled = (data) => {
      fetchStats();
      fetchDepartmentTickets();
      addActivity(
        `Ticket #${data.ticketNumber} ${
          data.status === "hold" ? "stepped away" : "returned"
        }`
      );
    };

    const onTicketJoined = (data) => {
      fetchStats();
      fetchDepartmentTickets();
      fetchAppointments();
      addActivity(`Ticket #${data.ticketNumber || "New"} joined queue`);
    };

    socket.on("ticket_called", onTicketCalled);
    socket.on("ticket_completed", onTicketCompleted);
    socket.on("ticket_no_show", onTicketNoShow);
    socket.on("ticket_cancelled", onTicketCancelled);
    socket.on("ticket_transferred_out", onTicketTransferredOut);
    socket.on("ticket_transferred_in", onTicketTransferredIn);
    socket.on("emergency_started", onEmergencyStarted);
    socket.on("emergency_ended", onEmergencyEnded);
    socket.on("queue_pause_toggled", onPauseToggled);
    socket.on("ticket_hold_toggled", onHoldToggled);
    socket.on("ticket_joined", onTicketJoined);

    return () => {
      socket.off("ticket_called", onTicketCalled);
      socket.off("ticket_completed", onTicketCompleted);
      socket.off("ticket_no_show", onTicketNoShow);
      socket.off("ticket_cancelled", onTicketCancelled);
      socket.off("ticket_transferred_out", onTicketTransferredOut);
      socket.off("ticket_transferred_in", onTicketTransferredIn);
      socket.off("emergency_started", onEmergencyStarted);
      socket.off("emergency_ended", onEmergencyEnded);
      socket.off("queue_pause_toggled", onPauseToggled);
      socket.off("ticket_hold_toggled", onHoldToggled);
      socket.off("ticket_joined", onTicketJoined);
    };
  }, [
    staff?._id,
    fetchStats,
    fetchActiveTicketDetails,
    fetchAppointments,
    fetchDepartmentTickets,
  ]);

  /* ACTIONS */
  const handleCallNext = async () => {
    try {
      const data = await callNextTicket();
      setCurrentTicket(data.ticketNumber);
      if (data.ticketId) fetchActiveTicketDetails(data.ticketId);
      toast.success(`Now serving #${data.ticketNumber}`);
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.message || "No waiting tickets in queue");
    }
  };

  const handleStartVideoCall = async () => {
    if (!activeTicketData?._id) {
      toast.error("Call a student ticket before starting a video call.");
      return;
    }
    try {
      const call = await startVideoCall(activeTicketData._id);
      window.dispatchEvent(new CustomEvent("open-video-call", { detail: call }));
      toast.success("Video call started. Waiting for student to join.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not start video call");
    }
  };

  const handleCompleteTicket = async () => {
    if (completing) return;
    try {
      setCompleting(true);
      const data = await completeTicket();
      toast.success(data.message || "Ticket completed");
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.message || "No active ticket to complete");
      setCompleting(false);
    }
  };

  const handleTogglePause = async () => {
    try {
      const data = await togglePauseQueue();
      setIsPaused(data.isPaused);
      toast.success(data.message);
    } catch {
      toast.error("Failed to toggle queue pause");
    }
  };

  const handleIncreaseLimit = async () => {
    if (!increaseBy || Number(increaseBy) <= 0) return;
    try {
      const data = await increaseQueueLimit(Number(increaseBy));
      toast.success(`Queue limit updated to ${data.maxTickets}`);
      setIncreaseBy("");
    } catch {
      toast.error("Failed to update queue limit");
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastMsg.trim()) return;
    try {
      await sendBroadcast(broadcastMsg);
      toast.success("Broadcast sent to all waiting students.");
      setBroadcastMsg("");
    } catch {
      toast.error("Failed to send broadcast");
    }
  };

  const handleGenerateQR = async () => {
    try {
      setQrLoading(true);
      const res = await api.get("/staff/department/qr");
      setQrData(res.data);
    } catch {
      toast.error("Failed to generate department QR");
    } finally {
      setQrLoading(false);
    }
  };

  const handleStartEmergency = async (id = null) => {
    try {
      const payload = { note: "Emergency in progress" };
      if (id) payload.emergencyId = id;
      await api.post("/staff/emergency/start", payload);
      toast.success("Emergency priority session started.");
      fetchEmergencyCount();
      fetchEmergencies();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to start emergency");
    }
  };

  const handleEndEmergency = async () => {
    try {
      await api.post("/staff/emergency/end");
      toast.success("Emergency resolved.");
    } catch {
      toast.error("Failed to resolve emergency");
    }
  };

  const handleApproveEmergency = async (id) => {
    try {
      await api.post(`/staff/emergency/approve/${id}`);
      toast.success("Emergency approved and prioritized at top of queue.");
      fetchEmergencyCount();
      fetchEmergencies();
    } catch {
      toast.error("Failed to approve emergency");
    }
  };

  const handleRejectEmergency = async (id) => {
    try {
      await api.post(`/staff/emergency/reject/${id}`);
      toast.success("Emergency request declined.");
      fetchEmergencyCount();
      fetchEmergencies();
    } catch {
      toast.error("Failed to decline emergency");
    }
  };

  const handleMarkNoShow = async () => {
    if (!activeTicketData) return;
    try {
      await markNoShow(activeTicketData._id);
      toast.success(`Ticket #${activeTicketData.ticketNumber} marked as no-show.`);
      setCurrentTicket(null);
      setActiveTicketData(null);
      fetchStats();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to mark no-show");
    }
  };

  const handleAddNote = async () => {
    if (!note.trim() || !activeTicketData) return;
    try {
      const res = await api.post("/staff/add-note", {
        ticketId: activeTicketData._id,
        content: note,
      });
      setNote("");
      if (res.data.ticket) setActiveTicketData(res.data.ticket);
      else fetchActiveTicketDetails(activeTicketData._id);
      toast.success("Internal note added.");
    } catch {
      toast.error("Failed to add note");
    }
  };

  const handleTransfer = async () => {
    if (!selectedDept || !activeTicketData) return;
    try {
      await api.post("/staff/transfer", {
        ticketId: activeTicketData._id,
        toDepartmentId: selectedDept,
        internalNote: transferNote,
        targetPosition: targetPos ? parseInt(targetPos, 10) : null,
      });
      toast.success(`Ticket #${activeTicketData.ticketNumber} transferred.`);
      setCurrentTicket(null);
      setActiveTicketData(null);
      setSelectedDept("");
      setTransferNote("");
      setTargetPos("");
      fetchStats();
    } catch {
      toast.error("Transfer failed");
    }
  };

  const handleOpenSupportDetails = async (reqItem) => {
    setSelectedSupportRequest(reqItem);
    try {
      const fresh = await getSupportRequestById(reqItem._id);
      setSelectedSupportRequest(fresh);
    } catch {
      // Keep cached record if detail fetch fails
    }
  };

  const handleSupportUpdate = async (requestId, payload) => {
    try {
      setUpdatingSupport(true);
      const res = await updateSupportRequest(requestId, payload);
      await fetchSupportRequests();
      if (res?.request) {
        setSelectedSupportRequest(res.request);
      }
      toast.success("Service request updated.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update request");
    } finally {
      setUpdatingSupport(false);
    }
  };

  const filteredSupportRequests = useMemo(() => {
    const q = supportSearch.trim().toLowerCase();
    return supportRequests.filter((r) => {
      if (supportStatusFilter !== "all" && r.status !== supportStatusFilter) return false;
      if (supportCategoryFilter !== "all" && r.category !== supportCategoryFilter) return false;
      if (!q) return true;
      return (
        (r.referenceId || "").toLowerCase().includes(q) ||
        (r.subject || "").toLowerCase().includes(q) ||
        (r.student?.fullName || "").toLowerCase().includes(q)
      );
    });
  }, [supportRequests, supportSearch, supportStatusFilter, supportCategoryFilter]);

  const openSupportCount = supportRequests.filter(
    (r) => r.status === "open" || r.status === "in-progress"
  ).length;

  const tabs = [
    { id: "overview", label: "Live Operations", icon: Activity, badge: pendingEmergencies },
    { id: "helpdesk", label: "Support Requests", icon: HelpCircle, badge: openSupportCount },
    { id: "services", label: "Dept. Services", icon: Compass },
    { id: "intelligence", label: "Dept. Intelligence", icon: BarChart3 },
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "history", label: "Emergency Log", icon: RotateCcw },
    { id: "settings", label: "Queue Controls", icon: Settings },
    { id: "qr", label: "QR Access Code", icon: QrCode },
    { id: "profile", label: "My Profile", icon: User },
  ];

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)]">
      <DashboardSidebar
        title="Staff Operations"
        subtitle={staff?.department?.name || "Department Counter"}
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
              {/* ==================== TAB: LIVE OPERATIONS ==================== */}
              {activeTab === "overview" && (
                <div className="space-y-6">
                  {/* STAFF OPERATIONS COMMAND BANNER */}
                  <section
                    data-tour="staff-command"
                    className="relative overflow-hidden rounded-3xl bg-[#01263A] text-white p-6 sm:p-7 shadow-[var(--shadow-lg)]"
                  >
                    <div className="cf-ambient-mesh absolute inset-0 pointer-events-none" aria-hidden="true" />
                    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            tone={isPaused ? "warning" : "success"}
                            dot
                            pulse={!isPaused}
                          >
                            {isPaused ? "Queue Paused" : "Operations Live"}
                          </Badge>
                          <span className="text-xs text-white/70 font-medium">
                            {staff?.fullName ? `Counter Lead · ${staff.fullName}` : "Staff Operations"}
                          </span>
                        </div>
                        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                          {staff?.department?.name || "Department Operations"}
                        </h1>
                        <p className="text-xs sm:text-sm text-white/75 max-w-2xl">
                          Call next tokens, manage active student consultations, respond to support requests, and control live counter availability.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => setActiveTab("helpdesk")}
                        >
                          <HelpCircle size={14} /> Requests
                          {openSupportCount > 0 ? ` (${openSupportCount})` : ""}
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setActiveTab("intelligence")}
                          className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                        >
                          <BarChart3 size={14} /> Intelligence
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={handleTogglePause}
                          className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                        >
                          {isPaused ? (
                            <>
                              <Play size={14} /> Resume Queue
                            </>
                          ) : (
                            <>
                              <Pause size={14} /> Pause Queue
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  </section>

                  {/* PENDING EMERGENCY ALERT PANEL */}
                  {pendingEmergencies > 0 && (
                    <Card className="p-5 border-[var(--status-danger-border)] bg-[var(--status-danger-bg)]">
                      <div className="flex items-center gap-2.5 text-[var(--status-danger)] mb-4">
                        <AlertTriangle size={19} />
                        <h3 className="font-display text-sm font-bold uppercase tracking-wider">
                          {pendingEmergencies} Pending Emergency{" "}
                          {pendingEmergencies === 1 ? "Request" : "Requests"}
                        </h3>
                      </div>

                      <div className="space-y-3">
                        {emergencies.map((e) => (
                          <div
                            key={e._id}
                            className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-color)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-sm text-[var(--text-primary)]">
                                  {e.student?.fullName || e.student?.name || "Student Request"}
                                </p>
                                <Badge tone="warning" className="capitalize">
                                  {e.status}
                                </Badge>
                              </div>
                              <p className="text-xs text-[var(--text-secondary)] mt-1">
                                Reason: {e.reason}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {e.proof && (
                                <a
                                  href={`${import.meta.env.VITE_API_URL.replace(
                                    "/api",
                                    ""
                                  )}${e.proof}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                                >
                                  <FileText size={13} /> View Proof
                                </a>
                              )}
                              {e.status === "pending" ? (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => handleApproveEmergency(e._id)}
                                  >
                                    Approve
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleRejectEmergency(e._id)}
                                  >
                                    Decline
                                  </Button>
                                </>
                              ) : (
                                e.status === "approved" &&
                                !emergencyActive && (
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    onClick={() => handleStartEmergency(e._id)}
                                  >
                                    Start Priority Service
                                  </Button>
                                )
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}

                  {/* KPI ROW */}
                  <Motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4"
                  >
                    <StatCard label="Waiting" value={stats.waiting} icon={Users} tone="orange" />
                    <StatCard label="On Hold" value={stats.onHold} icon={Coffee} tone="warning" />
                    <StatCard label="Serving" value={stats.serving} icon={Activity} tone="navy" />
                    <StatCard
                      label="Completed"
                      value={stats.served}
                      icon={CheckCircle2}
                      tone="success"
                    />
                    <StatCard label="Total Today" value={stats.total} icon={Clock} tone="info" />
                  </Motion.div>

                  {/* NOW SERVING + ACTION BAR */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <Card data-tour="staff-serving" className="lg:col-span-7 overflow-hidden flex flex-col">
                      <div className="bg-[#02324D] text-white p-7 sm:p-9 text-center flex-1 flex flex-col items-center justify-center">
                        <p className="text-xs font-bold uppercase tracking-[0.22em] text-white/65">
                          Currently Serving
                        </p>
                        <h2 className="mt-3 font-display text-6xl sm:text-7xl font-extrabold tracking-tight tabular-nums">
                          {currentTicket || (
                            <span className="text-white/25">IDLE</span>
                          )}
                        </h2>
                        {activeTicketData?.user?.fullName && (
                          <p className="mt-2 text-sm text-white/80">
                            {activeTicketData.user.fullName}
                          </p>
                        )}
                        {emergencyActive && (
                          <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-red-500/20 border border-red-400/40 px-4 py-1 text-xs font-bold text-red-200">
                            <Flame size={14} /> Emergency Priority Mode Active
                          </div>
                        )}
                      </div>

                      <div className="p-5 bg-[var(--surface-card)] border-t border-[var(--border-color)] flex flex-wrap items-center justify-center gap-3">
                        <Button
                          variant="primary"
                          size="lg"
                          onClick={handleCallNext}
                          disabled={stats.waiting === 0 || emergencyActive}
                        >
                          Call Next <ArrowRight size={16} />
                        </Button>

                        {emergencyActive ? (
                          <Button variant="navy" size="lg" onClick={handleEndEmergency}>
                            <CheckCircle2 size={16} /> Resolve Emergency
                          </Button>
                        ) : (
                          <>
                            <Button
                              variant="navy"
                              size="lg"
                              onClick={handleStartVideoCall}
                              disabled={!activeTicketData?._id}
                            >
                              <Video size={16} /> Video Call
                            </Button>
                            <Button
                              variant="secondary"
                              size="lg"
                              onClick={handleCompleteTicket}
                              loading={completing}
                              disabled={!currentTicket}
                            >
                              Complete Ticket
                            </Button>
                          </>
                        )}

                        {activeTicketData && (
                          <Button
                            variant="dangerOutline"
                            size="lg"
                            onClick={handleMarkNoShow}
                            disabled={arrivalTimeLeft > 0}
                            title={
                              arrivalTimeLeft > 0
                                ? "Available after the 5-minute arrival window expires"
                                : "Mark ticket as no-show"
                            }
                          >
                            No-Show{" "}
                            {arrivalTimeLeft > 0 &&
                              `(${Math.floor(arrivalTimeLeft / 60)}:${String(
                                arrivalTimeLeft % 60
                              ).padStart(2, "0")})`}
                          </Button>
                        )}
                      </div>
                    </Card>

                    {/* LIVE ACTIVITY FEED */}
                    <Card className="lg:col-span-5 overflow-hidden flex flex-col">
                      <CardHeader
                        title="Live Activity Feed"
                        description="Real-time department events"
                      />
                      <div className="p-5 flex-1 overflow-y-auto max-h-[340px] custom-scrollbar">
                        {activityFeed.length === 0 ? (
                          <p className="text-xs text-[var(--text-tertiary)] text-center py-10">
                            Queue activity will appear here as tickets move.
                          </p>
                        ) : (
                          <ul className="divide-y divide-[var(--border-color)]">
                            {activityFeed.map((act) => (
                              <li
                                key={act.id}
                                className="py-2.5 flex items-center justify-between gap-3 text-sm"
                              >
                                <span className="text-[var(--text-primary)]">
                                  {act.message}
                                </span>
                                <span className="text-xs text-[var(--text-tertiary)] shrink-0 font-mono">
                                  {act.time}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </Card>
                  </div>

                  {/* ACTIVE TICKET NOTES & TRANSFER */}
                  {activeTicketData && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <Card className="overflow-hidden flex flex-col">
                        <CardHeader
                          title="Internal Ticket Notes"
                          description={`Private notes for #${activeTicketData.ticketNumber}`}
                        />
                        <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                          <div className="space-y-2.5 max-h-48 overflow-y-auto custom-scrollbar">
                            {activeTicketData.notes?.length > 0 ? (
                              activeTicketData.notes.map((n, i) => (
                                <div
                                  key={i}
                                  className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3"
                                >
                                  <p className="text-sm text-[var(--text-primary)]">
                                    {n.content}
                                  </p>
                                  <div className="flex justify-between mt-1.5 text-[11px] text-[var(--text-tertiary)]">
                                    <span>{n.author?.fullName || "Staff"}</span>
                                    <span>
                                      {new Date(n.createdAt).toLocaleTimeString([], {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </span>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <p className="text-xs text-[var(--text-tertiary)] text-center py-6">
                                No internal notes recorded for this ticket.
                              </p>
                            )}
                          </div>
                          <div className="flex gap-2">
                            <input
                              placeholder="Add an internal note…"
                              value={note}
                              onChange={(e) => setNote(e.target.value)}
                              className="cf-input text-sm"
                            />
                            <Button variant="navy" onClick={handleAddNote}>
                              Add
                            </Button>
                          </div>
                        </div>
                      </Card>

                      <Card className="overflow-hidden">
                        <CardHeader
                          title="Transfer Ticket"
                          description="Route this ticket to another department queue"
                          action={<ArrowRightLeft size={16} className="text-[#F36621]" />}
                        />
                        <div className="p-5 space-y-3.5">
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                Target Department
                              </label>
                              <select
                                value={selectedDept}
                                onChange={(e) => setSelectedDept(e.target.value)}
                                className="cf-input text-sm"
                              >
                                <option value="">Select department…</option>
                                {departments
                                  .filter((d) => d._id !== staff?.department?._id)
                                  .map((d) => (
                                    <option key={d._id} value={d._id}>
                                      {d.name}
                                    </option>
                                  ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                                Target Position
                              </label>
                              <select
                                value={targetPos}
                                onChange={(e) => setTargetPos(e.target.value)}
                                className="cf-input text-sm"
                              >
                                <option value="">End of Queue (Standard)</option>
                                <option value="1">1st Position (Priority)</option>
                                <option value="2">2nd Position (Fast-track)</option>
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                              Transfer Note (private)
                            </label>
                            <textarea
                              rows={2}
                              placeholder="Reason for transfer…"
                              value={transferNote}
                              onChange={(e) => setTransferNote(e.target.value)}
                              className="cf-input resize-none text-sm"
                            />
                          </div>

                          <Button
                            variant="navy"
                            className="w-full"
                            onClick={handleTransfer}
                            disabled={!selectedDept}
                          >
                            Confirm Transfer
                          </Button>
                        </div>
                      </Card>
                    </div>
                  )}

                  {/* FULL QUEUE TABLE */}
                  <Card className="overflow-hidden">
                    <CardHeader
                      title="Active Department Queue"
                      description="All waiting, serving, and on-hold tickets in priority order"
                      action={<Badge tone="navy">{allTickets.length} active</Badge>}
                    />
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Ticket</th>
                            <th>Student / Visitor</th>
                            <th>Status</th>
                            <th>Position</th>
                            <th>Joined</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allTickets.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="text-center py-10 text-[var(--text-secondary)]"
                              >
                                The queue is currently empty.
                              </td>
                            </tr>
                          ) : (
                            allTickets.map((t) => (
                              <tr key={t._id}>
                                <td className="font-bold">{t.ticketNumber}</td>
                                <td>
                                  <p className="font-semibold text-[var(--text-primary)]">
                                    {t.studentName || "Guest"}
                                  </p>
                                  <p className="text-xs text-[var(--text-tertiary)]">
                                    {t.studentID || "GUEST"}
                                  </p>
                                </td>
                                <td>
                                  <Badge
                                    tone={
                                      t.status === "serving"
                                        ? "orange"
                                        : t.status === "hold"
                                        ? "warning"
                                        : "info"
                                    }
                                    className="capitalize"
                                  >
                                    {t.status}
                                  </Badge>
                                </td>
                                <td className="font-mono text-xs text-[var(--text-secondary)]">
                                  {t.status === "waiting"
                                    ? `#${t.waitingPosition}`
                                    : t.status === "serving"
                                    ? "SERVING"
                                    : "HOLD"}
                                </td>
                                <td className="text-xs text-[var(--text-secondary)]">
                                  {new Date(t.joinedAt).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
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

              {/* ==================== TAB: SUPPORT REQUESTS ==================== */}
              {activeTab === "helpdesk" && (
                <div data-tour="staff-requests" className="space-y-6">
                  <PageHeader
                    eyebrow="Department Service Requests"
                    title="Student Support Requests"
                    description="Review, filter, and respond to service requests assigned to your department."
                    actions={
                      <Badge tone="orange">
                        {openSupportCount} open / in progress
                      </Badge>
                    }
                  />

                  <Card className="overflow-hidden">
                    <CardHeader
                      title={`Assigned Requests (${filteredSupportRequests.length})`}
                      description="Select any request to inspect full history, update status, and send a response"
                      action={
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative w-full sm:w-56">
                            <Search
                              size={14}
                              className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                            />
                            <input
                              value={supportSearch}
                              onChange={(e) => setSupportSearch(e.target.value)}
                              placeholder="Search Ref ID, subject, student…"
                              className="cf-input !min-h-9 !py-1.5 !pl-8 text-xs"
                            />
                          </div>
                          <select
                            value={supportStatusFilter}
                            onChange={(e) => setSupportStatusFilter(e.target.value)}
                            aria-label="Filter requests by status"
                            className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
                          >
                            <option value="all">All Statuses</option>
                            <option value="open">Open</option>
                            <option value="in-progress">In Progress</option>
                            <option value="visit-required">Visit Required</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                          <select
                            value={supportCategoryFilter}
                            onChange={(e) => setSupportCategoryFilter(e.target.value)}
                            aria-label="Filter requests by category"
                            className="cf-input !w-auto !min-h-9 !py-1.5 text-xs"
                          >
                            <option value="all">All Categories</option>
                            <option value="term-registration">Term Registration</option>
                            <option value="college-email">College Email</option>
                            <option value="erp">ERP</option>
                            <option value="documents">Documents</option>
                            <option value="other">Other</option>
                          </select>
                        </div>
                      }
                    />

                    {filteredSupportRequests.length === 0 ? (
                      <div className="p-8">
                        <EmptyState
                          icon={HelpCircle}
                          title={
                            supportRequests.length === 0
                              ? "No student support requests yet"
                              : "No requests match your filters"
                          }
                          description={
                            supportRequests.length === 0
                              ? "Incoming service requests for your department will appear here in real time."
                              : "Adjust your search query or status/category filter."
                          }
                          className="!border-0 !shadow-none"
                        />
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="cf-table">
                          <thead>
                            <tr>
                              <th>Reference ID</th>
                              <th>Subject</th>
                              <th>Student</th>
                              <th>Category</th>
                              <th>Status</th>
                              <th>Updated</th>
                              <th className="text-right">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredSupportRequests.map((request) => {
                              const statusMeta =
                                REQUEST_STATUS_META[request.status] ||
                                REQUEST_STATUS_META.open;
                              return (
                                <tr
                                  key={request._id}
                                  onClick={() => handleOpenSupportDetails(request)}
                                  className="cursor-pointer"
                                >
                                  <td className="font-mono text-xs font-bold text-[#02324D] dark:text-sky-300 whitespace-nowrap">
                                    {request.referenceId}
                                  </td>
                                  <td>
                                    <p className="font-semibold text-[var(--text-primary)] max-w-xs truncate">
                                      {request.subject}
                                    </p>
                                    {request.responses?.length > 0 && (
                                      <p className="text-[11px] text-[var(--text-secondary)] inline-flex items-center gap-1 mt-0.5">
                                        <MessageSquare size={11} className="text-[#F36621]" />
                                        {request.responses.length}{" "}
                                        {request.responses.length === 1
                                          ? "response"
                                          : "responses"}
                                      </p>
                                    )}
                                  </td>
                                  <td>
                                    <p className="font-medium text-xs text-[var(--text-primary)]">
                                      {request.student?.fullName || "Student"}
                                    </p>
                                    <p className="text-[11px] text-[var(--text-tertiary)]">
                                      {request.student?.email || ""}
                                    </p>
                                  </td>
                                  <td className="text-xs text-[var(--text-secondary)]">
                                    {CATEGORY_LABELS[request.category] || request.category}
                                  </td>
                                  <td>
                                    <div className="flex flex-col items-start gap-1">
                                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                                      {request.sla?.label && (
                                        <span
                                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                            request.sla.state === "breached"
                                              ? "bg-red-500/12 text-red-600 dark:text-red-400"
                                              : request.sla.state === "at-risk"
                                                ? "bg-amber-500/12 text-amber-700 dark:text-amber-300"
                                                : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                          }`}
                                        >
                                          SLA: {request.sla.label}
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                                    {new Date(
                                      request.lastActivityAt ||
                                        request.updatedAt ||
                                        request.createdAt
                                    ).toLocaleString([], {
                                      dateStyle: "short",
                                      timeStyle: "short",
                                    })}
                                  </td>
                                  <td className="text-right">
                                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F36621]">
                                      Manage <ArrowUpRight size={13} />
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>

                  <RequestDetailDrawer
                    request={selectedSupportRequest}
                    onClose={() => setSelectedSupportRequest(null)}
                    mode="staff"
                    onStaffUpdate={handleSupportUpdate}
                    onTransfer={async (reqId, payload) => {
                      const res = await transferSupportRequest(reqId, payload);
                      toast.success(res?.message || "Request transferred successfully");
                      setSelectedSupportRequest(null);
                      await fetchSupportRequests();
                    }}
                    onRequestUpdated={(updated) => {
                      setSelectedSupportRequest((prev) => ({
                        ...updated,
                        serviceDocumentRequirements:
                          prev?.serviceDocumentRequirements || [],
                      }));
                      fetchSupportRequests();
                    }}
                    updating={updatingSupport}
                  />
                </div>
              )}

              {/* ==================== TAB: DEPT. SERVICES ==================== */}
              {activeTab === "services" && (
                <div data-tour="staff-services">
                  <ServiceManager
                    mode="staff"
                    staffDepartment={staff?.department}
                  />
                </div>
              )}

              {/* ==================== TAB: DEPT. INTELLIGENCE ==================== */}
              {activeTab === "intelligence" && (
                <div data-tour="staff-intelligence">
                  <ServiceIntelligenceDashboard
                    mode="staff"
                    staffDepartment={staff?.department}
                  />
                </div>
              )}

              {/* ==================== TAB: APPOINTMENTS ==================== */}
              {activeTab === "appointments" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Daily Schedule"
                    title="Scheduled Appointments"
                    description="Review student visits booked for your department by date."
                    actions={
                      <input
                        type="date"
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className="cf-input !w-auto text-sm"
                      />
                    }
                  />

                  {appointments.length === 0 ? (
                    <EmptyState
                      icon={Calendar}
                      title="No appointments for this date"
                      description="Select another date above to view scheduled student visits."
                    />
                  ) : (
                    <Card className="overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="cf-table">
                          <thead>
                            <tr>
                              <th>Time Slot</th>
                              <th>Student</th>
                              <th>Purpose</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {appointments.map((appt) => (
                              <tr key={appt._id}>
                                <td className="font-mono font-bold text-[#02324D] dark:text-sky-300">
                                  {appt.timeSlot}
                                </td>
                                <td>
                                  <p className="font-semibold">
                                    {appt.user?.fullName || "Unknown Student"}
                                  </p>
                                  <p className="text-xs text-[var(--text-tertiary)]">
                                    {appt.user?.email || ""}
                                  </p>
                                </td>
                                <td className="text-[var(--text-secondary)]">
                                  {appt.purpose}
                                </td>
                                <td>
                                  <Badge
                                    tone={
                                      appt.status === "checked-in"
                                        ? "success"
                                        : appt.status === "booked"
                                        ? "info"
                                        : "danger"
                                    }
                                    className="capitalize"
                                  >
                                    {appt.status === "checked-in" ? (
                                      <CheckCircle2 size={12} />
                                    ) : appt.status === "booked" ? (
                                      <Clock size={12} />
                                    ) : (
                                      <XCircle size={12} />
                                    )}
                                    {appt.status.replace("-", " ")}
                                  </Badge>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* ==================== TAB: EMERGENCY HISTORY ==================== */}
              {activeTab === "history" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Priority Log"
                    title="Emergency Request History"
                    description="Complete record of emergency priority requests submitted to your department."
                  />

                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Student</th>
                            <th>Reason</th>
                            <th>Status</th>
                            <th>Submitted</th>
                            <th className="text-right">Proof</th>
                          </tr>
                        </thead>
                        <tbody>
                          {allEmergencies.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="text-center py-10 text-[var(--text-secondary)]"
                              >
                                No emergency requests recorded.
                              </td>
                            </tr>
                          ) : (
                            allEmergencies.map((e) => (
                              <tr key={e._id}>
                                <td>
                                  <p className="font-semibold">
                                    {e.student?.fullName || e.student?.name || "Student"}
                                  </p>
                                  <p className="text-xs text-[var(--text-tertiary)]">
                                    {e.student?.email}
                                  </p>
                                </td>
                                <td className="max-w-xs truncate text-[var(--text-secondary)]">
                                  {e.reason}
                                </td>
                                <td>
                                  <Badge
                                    tone={
                                      e.status === "resolved"
                                        ? "success"
                                        : e.status === "rejected"
                                        ? "danger"
                                        : e.status === "active"
                                        ? "warning"
                                        : "info"
                                    }
                                    className="capitalize"
                                  >
                                    {e.status}
                                  </Badge>
                                </td>
                                <td className="text-xs text-[var(--text-secondary)]">
                                  {new Date(e.createdAt).toLocaleString()}
                                </td>
                                <td className="text-right">
                                  {e.proof ? (
                                    <a
                                      href={`${import.meta.env.VITE_API_URL.replace(
                                        "/api",
                                        ""
                                      )}${e.proof}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#F36621] hover:underline"
                                    >
                                      View <ExternalLink size={12} />
                                    </a>
                                  ) : (
                                    "—"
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

              {/* ==================== TAB: QUEUE CONTROLS ==================== */}
              {activeTab === "settings" && (
                <div className="space-y-6 max-w-2xl">
                  <PageHeader
                    eyebrow="Department Controls"
                    title="Queue Settings & Broadcasts"
                    description="Pause counter service for breaks, extend daily ticket limits, or send announcements."
                  />

                  <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Pause Queue for Break
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {isPaused
                          ? "Queue is currently paused — students see a break notice."
                          : "Queue is actively accepting and calling tickets."}
                      </p>
                    </div>
                    <Button
                      variant={isPaused ? "primary" : "secondary"}
                      onClick={handleTogglePause}
                    >
                      {isPaused ? "Resume Queue" : "Pause Queue"}
                    </Button>
                  </Card>

                  <Card className="p-6 space-y-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        Extend Daily Queue Limit
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                        Add additional ticket capacity and reopen the queue if it reached its limit.
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <input
                        type="number"
                        min="1"
                        placeholder="Tickets to add (e.g. 20)"
                        value={increaseBy}
                        onChange={(e) => setIncreaseBy(e.target.value)}
                        className="cf-input"
                      />
                      <Button variant="navy" onClick={handleIncreaseLimit}>
                        Add Capacity
                      </Button>
                    </div>
                  </Card>

                  <Card className="p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#F36621]/12 text-[#F36621] flex items-center justify-center">
                        <Megaphone size={18} />
                      </div>
                      <div>
                        <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                          Department Broadcast
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Send a live announcement toast to all students waiting in your department.
                        </p>
                      </div>
                    </div>
                    <textarea
                      rows={3}
                      placeholder="Write an announcement (e.g. Counter 2 is now open for document verification)…"
                      value={broadcastMsg}
                      onChange={(e) => setBroadcastMsg(e.target.value)}
                      className="cf-input resize-none"
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        onClick={handleSendBroadcast}
                        disabled={!broadcastMsg.trim()}
                      >
                        <Send size={15} /> Send Broadcast
                      </Button>
                    </div>
                  </Card>
                </div>
              )}

              {/* ==================== TAB: QR ACCESS CODE ==================== */}
              {activeTab === "qr" && (
                <div className="space-y-6 max-w-md">
                  <PageHeader
                    eyebrow="Guest Entry"
                    title="Department QR Access Code"
                    description="Display this daily QR code at your counter so visitors can join the queue without signing in."
                  />

                  <Card className="p-8 text-center">
                    {qrData ? (
                      <div className="space-y-5">
                        <div className="bg-white p-4 rounded-2xl border border-[var(--border-color)] inline-block shadow-xs">
                          <img
                            src={qrData.qrCode}
                            alt="Department Guest Queue QR Code"
                            className="w-60 h-60 object-contain"
                          />
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] break-all font-mono bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 rounded-xl select-all">
                          {qrData.joinUrl}
                        </p>
                        <Button
                          variant="secondary"
                          className="w-full"
                          onClick={handleGenerateQR}
                          loading={qrLoading}
                        >
                          Refresh QR Code
                        </Button>
                      </div>
                    ) : (
                      <div className="py-6 space-y-5">
                        <div className="w-14 h-14 rounded-2xl bg-[#02324D]/10 dark:bg-sky-400/15 text-[#02324D] dark:text-sky-300 flex items-center justify-center mx-auto">
                          <QrCode size={26} />
                        </div>
                        <p className="text-sm text-[var(--text-secondary)]">
                          Generate today&apos;s department QR code for walk-in visitors.
                        </p>
                        <Button
                          variant="primary"
                          className="w-full"
                          onClick={handleGenerateQR}
                          loading={qrLoading}
                        >
                          Generate Daily QR Code
                        </Button>
                      </div>
                    )}
                  </Card>
                </div>
              )}
            </Motion.div>
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
