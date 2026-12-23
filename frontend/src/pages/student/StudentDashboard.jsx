import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { motion as Motion, AnimatePresence } from "framer-motion";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  Users,
  User,
  Clock,
  AlertTriangle,
  CheckCircle2,
  LayoutDashboard,
  PlusCircle,
  Calendar,
  Coffee,
  RotateCcw,
  Trophy,
  Zap,
  Flame,
  TrendingUp,
  HelpCircle,
  Video,
  MessageSquare,
  Ticket as TicketIcon,
  ArrowRight,
  Gamepad2,
  Compass,
  FileText,
  Sparkles,
  Radio,
  MapPin,
} from "lucide-react";
import CampusLiveMap from "../../components/CampusLiveMap";
import {
  getDepartments,
  joinQueue,
  getMyActiveTicket,
  cancelQueue,
  getCrowdStatus,
  getMyTicketHistory,
  getDepartmentTraffic,
  restoreTicket,
  toggleHold,
  submitFeedback,
} from "../../services/student";
import { getMySupportRequests } from "../../services/support";
import { getActiveCampusServices } from "../../services/campusServices";
import { REQUEST_STATUS_META } from "../../lib/supportConstants";
import { AVAILABILITY_META } from "../../lib/availabilityConstants";
import { socket } from "../../services/socket";
import FeedbackModal from "../../components/student/FeedbackModal";
import api from "../../services/api";
import DashboardSidebar from "../../components/DashboardSidebar";
import toast from "react-hot-toast";
import QueueRunner from "../../components/student/QueueRunner";
import StudentHelpdesk from "../../components/student/StudentHelpdesk";
import CampusServiceDirectory from "../../components/services/CampusServiceDirectory";
import { getActiveVideoCall } from "../../services/calls";
import {
  Button,
  Badge,
  Card,
  CardHeader,
  StatCard,
  GlassCard,
  ProgressIndicator,
  Modal,
  EmptyState,
  PageHeader,
} from "../../components/ui";
import { tabTransition, staggerContainer } from "../../lib/motion";

const CROWD_MAP = {
  GREEN: { label: "Low Traffic", tone: "success", pct: "30%", bar: "bg-emerald-500" },
  YELLOW: { label: "Moderate", tone: "warning", pct: "65%", bar: "bg-amber-500" },
  RED: { label: "High Traffic", tone: "danger", pct: "95%", bar: "bg-red-500" },
};

export default function StudentDashboard({ initialTab = "dashboard" }) {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(
    () => location.state?.tab || initialTab
  );
  const [prefillRequest, setPrefillRequest] = useState(null);

  useEffect(() => {
    const validTabs = new Set([
      "dashboard",
      "services",
      "map",
      "join",
      "helpdesk",
      "appointments",
      "history",
      "profile",
    ]);
    const handleNavigate = (event) => {
      const targetTab = event?.detail?.tab;
      if (targetTab && validTabs.has(targetTab)) {
        setActiveTab(targetTab);
      }
    };
    const handlePrefillRequest = (event) => {
      const detail = event?.detail;
      if (!detail || typeof detail !== "object") return;
      setPrefillRequest({
        departmentId: detail.departmentId || "",
        serviceId: detail.serviceId || "",
        serviceName: detail.serviceName || "",
        category: detail.category || "other",
        subject: detail.subject || "",
        description: detail.description || "",
        nonce: Date.now(),
      });
      setActiveTab("helpdesk");
    };
    window.addEventListener("campusflow-navigate", handleNavigate);
    window.addEventListener("campusflow-prefill-request", handlePrefillRequest);
    return () => {
      window.removeEventListener("campusflow-navigate", handleNavigate);
      window.removeEventListener("campusflow-prefill-request", handlePrefillRequest);
    };
  }, []);

  const storedUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  }, []);

  const [departments, setDepartments] = useState([]);
  const [joinDept, setJoinDept] = useState("");
  const [statusDept, setStatusDept] = useState("");

  const [ticketInfo, setTicketInfo] = useState(null);
  const [servingTickets, setServingTickets] = useState([]);
  const [myDepartmentId, setMyDepartmentId] = useState(null);

  const [queueOpen, setQueueOpen] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [pauseMessage, setPauseMessage] = useState("");
  const [crowdStatus, setCrowdStatus] = useState(null);
  const [ticketHistory, setTicketHistory] = useState([]);
  const [emergencyHistory, setEmergencyHistory] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [featuredServices, setFeaturedServices] = useState([]);

  useEffect(() => {
    const handleAgentSync = async (event) => {
      const syncList = event?.detail?.sync || [];
      if (syncList.includes("requests")) {
        getMySupportRequests()
          .then((reqs) => setMyRequests(Array.isArray(reqs) ? reqs : []))
          .catch(() => {});
      }
      if (syncList.includes("queue")) {
        try {
          const active = await getMyActiveTicket();
          if (active) {
            setTicketInfo(active);
            setMyDepartmentId(active.departmentId);
            setJoinDept(active.departmentId);
          } else {
            setTicketInfo(null);
          }
        } catch {
          setTicketInfo(null);
        }
      }
    };
    window.addEventListener("campusflow-agent-sync", handleAgentSync);
    return () => window.removeEventListener("campusflow-agent-sync", handleAgentSync);
  }, []);

  const [feedbackTicketId, setFeedbackTicketId] = useState(null);
  const [emergencyRequested, setEmergencyRequested] = useState(false);

  const [showEmergencyForm, setShowEmergencyForm] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState("");
  const [emergencyProof, setEmergencyProof] = useState(null);

  const [trafficData, setTrafficData] = useState([]);
  const [noShowTicket, setNoShowTicket] = useState(null);
  const [graceTime, setGraceTime] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [initialWaitingPosition, setInitialWaitingPosition] = useState(null);
  const [badges, setBadges] = useState([]);

  // Appointments
  const [appointments, setAppointments] = useState([]);
  const [apptDept, setApptDept] = useState("");
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("");
  const [apptPurpose, setApptPurpose] = useState("");
  const [availableSlots, setAvailableSlots] = useState([]);

  // Deflection modal
  const [showDeflection, setShowDeflection] = useState(false);
  const [deflectionContent, setDeflectionContent] = useState(null);

  const joinedRoomRef = useRef(false);
  const ticketIdRef = useRef(null);

  useEffect(() => {
    ticketIdRef.current = ticketInfo?._id || null;
  }, [ticketInfo?._id]);

  const chartData = useMemo(() => {
    const fullDay = Array.from({ length: 24 }, (_, i) => ({
      hour: i,
      display: `${i === 0 ? 12 : i > 12 ? i - 12 : i}${i >= 12 ? "PM" : "AM"}`,
      count: 0,
    }));
    trafficData.forEach((d) => {
      if (fullDay[d._id]) fullDay[d._id].count = d.count;
    });
    return fullDay.slice(8, 19);
  }, [trafficData]);

  const arrivalTimeLeft = useMemo(() => {
    if (ticketInfo?.status !== "serving" || !ticketInfo?.calledAt) return 0;
    const elapsed = Math.floor((nowMs - new Date(ticketInfo.calledAt).getTime()) / 1000);
    return Math.max(0, 300 - elapsed);
  }, [ticketInfo?.status, ticketInfo?.calledAt, nowMs]);

  useEffect(() => {
    if (ticketInfo?.status !== "serving" || !ticketInfo?.calledAt) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticketInfo?.status, ticketInfo?.calledAt]);

  useEffect(() => {
    if (ticketInfo && !initialWaitingPosition) {
      const t = setTimeout(() => setInitialWaitingPosition(ticketInfo.waitingPosition), 0);
      return () => clearTimeout(t);
    }
    if (!ticketInfo && initialWaitingPosition) {
      const t = setTimeout(() => setInitialWaitingPosition(null), 0);
      return () => clearTimeout(t);
    }
  }, [ticketInfo, initialWaitingPosition]);

  const resetState = useCallback((msg) => {
    setTicketInfo(null);
    setMyDepartmentId(null);
    setJoinDept("");
    setServingTickets([]);
    joinedRoomRef.current = false;
    if (msg) toast(msg);
  }, []);

  const joinRoomOnce = useCallback((departmentId) => {
    if (!departmentId || joinedRoomRef.current) return;
    const id =
      typeof departmentId === "object"
        ? departmentId._id || departmentId.toString()
        : departmentId;
    socket.emit("join_department", id);
    if (ticketIdRef.current) socket.emit("join_ticket", ticketIdRef.current);
    joinedRoomRef.current = true;
  }, []);

  const refreshTicketInfo = useCallback(async () => {
    try {
      const ticket = await getMyActiveTicket();
      if (ticket) {
        setTicketInfo(ticket);
        setMyDepartmentId(ticket.departmentId);
      } else if (ticketInfo) {
        setTicketInfo(null);
        setMyDepartmentId(null);
      }
    } catch (err) {
      console.error("Failed to refresh ticket info:", err);
    }
  }, [ticketInfo]);

  const fetchServingTickets = useCallback(async (deptId) => {
    if (!deptId) return;
    try {
      const res = await api.get(`/queue/current-serving/${deptId}`);
      setServingTickets(res.data.servingTickets || []);
    } catch (err) {
      console.error("Failed to fetch serving tickets:", err);
    }
  }, []);

  /* SOCKET LISTENERS */
  useEffect(() => {
    if (!socket.connected) socket.connect();

    const onEmergencyStarted = (data) => {
      setServingTickets([{ ticketNumber: "EMERGENCY" }]);
      toast.error(data?.note || "Emergency priority service in progress.", { duration: 6000 });
    };
    const onEmergencyEnded = () => {
      setEmergencyRequested(false);
      setServingTickets([]);
      toast.success("Emergency resolved. Queue resumed.");
      refreshTicketInfo();
      if (myDepartmentId || joinDept) fetchServingTickets(myDepartmentId || joinDept);
    };
    const onTicketCalled = (data) => {
      setServingTickets((prev) => {
        const other = prev.filter(
          (t) => t.servedBy !== data.servedBy && t.ticketNumber !== "EMERGENCY"
        );
        return [
          ...other,
          { ticketNumber: data.ticketNumber, servedBy: data.servedBy, priority: data.priority },
        ];
      });
      if (ticketInfo && data.ticketNumber === ticketInfo.ticketNumber) {
        toast.success(`It's your turn! Ticket ${data.ticketNumber} is being called.`, {
          duration: 9000,
        });
        if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("KIET CampusFlow — It's Your Turn!", {
            body: `Ticket ${data.ticketNumber} is now being served. Please proceed to the counter.`,
          });
        }
      }
      refreshTicketInfo();
    };
    const onTicketCompleted = (data) => {
      setServingTickets((prev) => prev.filter((t) => t.ticketNumber !== data.ticketNumber));
      if (ticketInfo && data.ticketNumber === ticketInfo.ticketNumber) {
        resetState();
        toast.success("Your service ticket has been completed.");
      }
      refreshTicketInfo();
    };
    const onTicketCancelled = () => {
      resetState("You have left the queue.");
      refreshTicketInfo();
    };
    const onQueueStatusChanged = (data) => setQueueOpen(data.isOpen);
    const onEmergencyYourTurn = () => {
      setServingTickets([{ ticketNumber: "EMERGENCY" }]);
      toast.success("Emergency priority: It's your turn now. Please proceed immediately.");
      if (navigator.vibrate) navigator.vibrate([500, 200, 500, 200, 500]);
    };
    const onEmergencyServed = () => {
      setEmergencyRequested(false);
      setServingTickets([]);
      toast.success("Emergency service completed.");
      joinedRoomRef.current = false;
    };
    const onEmergencyApproved = () => {
      toast.success("Your emergency request was approved and prioritized.");
      refreshTicketInfo();
    };
    const onEmergencyRejected = () => {
      toast.error("Your emergency request was declined. Please continue in the regular queue.");
      setEmergencyRequested(false);
    };
    const onPauseToggled = (data) => {
      setIsPaused(data.isPaused);
      setPauseMessage(data.pauseMessage);
      if (data.isPaused) toast("Queue temporarily paused by department staff.");
      else toast.success("Queue resumed.");
    };
    const onNoShow = (data) => {
      if (ticketInfo && data.ticketNumber === ticketInfo.ticketNumber) {
        setNoShowTicket(ticketInfo);
        setGraceTime(300);
        resetState();
        toast.error("Marked as no-show! You have 5 minutes to restore your spot.");
      }
      refreshTicketInfo();
    };
    const onBroadcast = (data) => {
      toast(
        <div>
          <p className="font-bold text-xs uppercase tracking-wider text-[#F36621] mb-0.5">
            {data.staffName || "Department Staff"} Announcement
          </p>
          <p className="text-sm">{data.message}</p>
        </div>,
        { duration: 7500 }
      );
    };
    const onTicketTransferred = (data) => {
      setMyDepartmentId(data.departmentId);
      setJoinDept(data.departmentId);
      joinedRoomRef.current = false;
      joinRoomOnce(data.departmentId);
      refreshTicketInfo();
      fetchServingTickets(data.departmentId);
      toast.success(`Ticket transferred to ${data.toDepartmentName}`);
    };
    const onHoldToggled = (data) => {
      setTicketInfo((prev) => {
        if (prev && data.ticketId === prev._id) {
          return { ...prev, status: data.status };
        }
        return prev;
      });
    };

    socket.on("ticket_called", onTicketCalled);
    socket.on("ticket_completed", onTicketCompleted);
    socket.on("ticket_cancelled", onTicketCancelled);
    socket.on("queue_status_changed", onQueueStatusChanged);
    socket.on("emergency_started", onEmergencyStarted);
    socket.on("emergency_ended", onEmergencyEnded);
    socket.on("emergency_your_turn", onEmergencyYourTurn);
    socket.on("emergency_served", onEmergencyServed);
    socket.on("emergency_approved", onEmergencyApproved);
    socket.on("emergency_rejected", onEmergencyRejected);
    socket.on("queue_pause_toggled", onPauseToggled);
    socket.on("you_marked_no_show", onNoShow);
    socket.on("ticket_joined", refreshTicketInfo);
    socket.on("ticket_transferred", onTicketTransferred);
    socket.on("broadcast", onBroadcast);
    socket.on("ticket_hold_toggled", onHoldToggled);

    return () => {
      socket.off("ticket_called", onTicketCalled);
      socket.off("ticket_completed", onTicketCompleted);
      socket.off("ticket_cancelled", onTicketCancelled);
      socket.off("queue_status_changed", onQueueStatusChanged);
      socket.off("emergency_started", onEmergencyStarted);
      socket.off("emergency_ended", onEmergencyEnded);
      socket.off("emergency_your_turn", onEmergencyYourTurn);
      socket.off("emergency_served", onEmergencyServed);
      socket.off("emergency_approved", onEmergencyApproved);
      socket.off("emergency_rejected", onEmergencyRejected);
      socket.off("queue_pause_toggled", onPauseToggled);
      socket.off("you_marked_no_show", onNoShow);
      socket.off("ticket_joined", refreshTicketInfo);
      socket.off("ticket_transferred", onTicketTransferred);
      socket.off("broadcast", onBroadcast);
      socket.off("ticket_hold_toggled", onHoldToggled);
    };
  }, [myDepartmentId, joinDept, refreshTicketInfo, fetchServingTickets, joinRoomOnce, ticketInfo, resetState]);

  useEffect(() => {
    if (!joinDept) return;
    const init = async () => {
      try {
        const res = await api.get("/student/emergency-status", {
          params: { departmentId: joinDept },
        });
        if (res.data?.active) {
          setServingTickets([{ ticketNumber: "EMERGENCY" }]);
        }
      } catch (err) {
        console.error("Check emergency failed:", err);
      }
      await fetchServingTickets(joinDept);
    };
    init();
  }, [joinDept, fetchServingTickets]);

  useEffect(() => {
    const fetchTraffic = async () => {
      if (!joinDept) {
        setTrafficData([]);
        return;
      }
      try {
        setTrafficData(await getDepartmentTraffic(joinDept));
      } catch (err) {
        console.error("Fetch traffic failed:", err);
      }
    };
    fetchTraffic();
  }, [joinDept]);

  useEffect(() => {
    const restoreTicketEffect = async () => {
      try {
        const ticket = await getMyActiveTicket();
        if (ticket) {
          setTicketInfo(ticket);
          setMyDepartmentId(ticket.departmentId);
          setJoinDept(ticket.departmentId);
          joinRoomOnce(ticket.departmentId);
        }
      } catch (err) {
        console.error("Restore ticket failed:", err);
      }
    };
    restoreTicketEffect();
  }, [joinRoomOnce]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split(".")[1]));
        if (payload.id || payload._id) socket.emit("join_user", payload.id || payload._id);
      } catch (err) {
        console.error("Token decode failed:", err);
      }
    }

    getDepartments()
      .then((depts) => {
        setDepartments(depts);
        if (Array.isArray(depts) && depts.length > 0) {
          setStatusDept((prev) => prev || depts[0]._id);
        }
      })
      .catch((err) => console.error("Fetch departments failed:", err));

    getMySupportRequests()
      .then((reqs) => setMyRequests(Array.isArray(reqs) ? reqs : []))
      .catch(() => {});

    getActiveCampusServices()
      .then((svcs) => setFeaturedServices(Array.isArray(svcs) ? svcs.slice(0, 4) : []))
      .catch(() => {});

    const fetchHistory = async () => {
      try {
        const history = await getMyTicketHistory();
        setTicketHistory(history);
        const res = await api.get("/student/emergency-history");
        setEmergencyHistory(res.data);

        const newBadges = [];
        if (history.length >= 5)
          newBadges.push({ name: "Queue Veteran", icon: Trophy, tone: "warning" });
        if (history.some((t) => new Date(t.joinedAt).getHours() < 10))
          newBadges.push({ name: "Early Bird", icon: Zap, tone: "info" });
        if (history.some((t) => t.status === "completed"))
          newBadges.push({ name: "Active Member", icon: CheckCircle2, tone: "success" });
        setBadges(newBadges);

        const activeReq = res.data.find(
          (e) => e.status === "pending" || e.status === "approved" || e.status === "active"
        );
        if (activeReq) setEmergencyRequested(true);
      } catch (err) {
        console.error("Fetch history failed:", err);
      }
    };
    fetchHistory();

    api
      .get("/appointments/my")
      .then((res) => setAppointments(res.data))
      .catch((err) => console.error("Fetch appointments failed:", err));
  }, []);

  useEffect(() => {
    if (joinDept) joinRoomOnce(joinDept);
  }, [joinDept, joinRoomOnce]);

  useEffect(() => {
    if (!statusDept) {
      const t = setTimeout(() => setCrowdStatus(null), 0);
      return () => clearTimeout(t);
    }
    getCrowdStatus(statusDept)
      .then(setCrowdStatus)
      .catch(() => setCrowdStatus(null));
  }, [statusDept]);

  useEffect(() => {
    if (graceTime <= 0) {
      if (noShowTicket) {
        const t = setTimeout(() => setNoShowTicket(null), 0);
        return () => clearTimeout(t);
      }
      return;
    }
    const timer = setInterval(() => setGraceTime((t) => t - 1), 1000);
    return () => clearInterval(timer);
  }, [graceTime, noShowTicket]);

  useEffect(() => {
    if (apptDept && apptDate) {
      api
        .get("/appointments/available", {
          params: { departmentId: apptDept, date: apptDate },
        })
        .then((res) => setAvailableSlots(res.data))
        .catch((err) => console.error("Fetch slots failed:", err));
    }
  }, [apptDept, apptDate]);

  /* HANDLERS */
  const executeJoinQueue = async () => {
    try {
      await joinQueue(joinDept);
      setTicketInfo(await getMyActiveTicket());
      setMyDepartmentId(joinDept);
      joinRoomOnce(joinDept);
      toast.success("Your CampusFlow queue ticket has been created.");
      setActiveTab("dashboard");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to join queue");
    }
  };

  const handleJoinQueue = () => {
    if (!joinDept) return;
    const dept = departments.find((d) => d._id === joinDept);
    const keywords = ["financial", "scholarship", "registrar", "transcript", "id card"];
    const nameMatch = keywords.some((k) => dept?.name?.toLowerCase().includes(k));

    if (nameMatch) {
      setDeflectionContent({
        title: `Before joining ${dept.name}…`,
        advice:
          "Many routine requests can be resolved faster through Student Self-Service Help without waiting in line.",
      });
      setShowDeflection(true);
    } else {
      executeJoinQueue();
    }
  };

  const handleCancelQueue = async () => {
    try {
      const res = await cancelQueue(myDepartmentId);
      resetState(res.message);
    } catch {
      toast.error("Failed to leave queue");
    }
  };

  const handleRejoinVideoCall = async () => {
    if (!ticketInfo?._id) return;
    try {
      const call = await getActiveVideoCall(ticketInfo._id);
      if (call) {
        window.dispatchEvent(new CustomEvent("open-video-call", { detail: call }));
      } else {
        toast("No active video call right now.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not open video call");
    }
  };

  const handleToggleHold = async () => {
    try {
      const res = await toggleHold();
      setTicketInfo((prev) => ({ ...prev, status: res.status }));
      toast.success(res.message);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update hold status");
    }
  };

  const handleRestoreTicket = async () => {
    if (!noShowTicket) return;
    try {
      const res = await restoreTicket(noShowTicket._id);
      setTicketInfo(await getMyActiveTicket());
      setMyDepartmentId(noShowTicket.departmentId);
      setJoinDept(noShowTicket.departmentId);
      setNoShowTicket(null);
      setGraceTime(0);
      toast.success(res.message);
      setActiveTab("dashboard");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to restore position");
    }
  };

  const handleSubmitEmergencyForm = async (e) => {
    e.preventDefault();
    const deptId = joinDept || myDepartmentId;
    if (!deptId) return toast.error("Please select a department first.");
    if (!emergencyReason.trim()) return toast.error("Please provide a reason.");
    if (!emergencyProof) return toast.error("Please upload supporting proof (JPEG, PNG, or PDF).");

    try {
      const formData = new FormData();
      formData.append("departmentId", deptId);
      formData.append("reason", emergencyReason);
      formData.append("proof", emergencyProof);

      await toast.promise(api.post("/student/emergency-request", formData), {
        loading: "Submitting priority request…",
        success: "Priority request submitted for staff review.",
        error: (err) => err.response?.data?.message || "Submission failed",
      });

      setEmergencyRequested(true);
      setShowEmergencyForm(false);
      setEmergencyReason("");
      setEmergencyProof(null);
      setActiveTab("dashboard");
    } catch {
      // Handled by toast.promise
    }
  };

  const handleSubmitFeedback = async (payload) => {
    await submitFeedback(payload);
    setFeedbackTicketId(null);
    toast.success("Thank you for your feedback!");
    setTicketHistory(await getMyTicketHistory());
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    try {
      await api.post("/appointments/book", {
        departmentId: apptDept,
        appointmentDate: apptDate,
        timeSlot: apptTime,
        purpose: apptPurpose,
      });
      toast.success("Appointment booked successfully!");
      setApptDept("");
      setApptDate("");
      setApptTime("");
      setApptPurpose("");
      const res = await api.get("/appointments/my");
      setAppointments(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Booking failed");
    }
  };

  const handleCancelAppointment = async (id) => {
    try {
      await api.put(`/appointments/cancel/${id}`);
      toast.success("Appointment cancelled.");
      const res = await api.get("/appointments/my");
      setAppointments(res.data);
    } catch {
      toast.error("Cancellation failed");
    }
  };

  const handleHelpdeskDepartment = (departmentName) => {
    const department = departments.find((item) =>
      item.name.toLowerCase().includes(departmentName.toLowerCase())
    );
    if (!department) {
      toast.error(`${departmentName} is not currently available.`);
      return;
    }
    setJoinDept(department._id);
    setActiveTab("join");
    toast.success(`${department.name} selected.`);
  };

  const handleDirectorySubmitRequest = (service) => {
    setPrefillRequest({
      departmentId: service.department?._id || "",
      serviceId: service._id || "",
      category: service.supportCategory || "other",
      subject: service.name || "",
      nonce: Date.now(),
    });
    setActiveTab("helpdesk");
  };

  const handleDirectoryJoinQueue = (service) => {
    if (service.department?._id) {
      setJoinDept(service.department._id);
      setActiveTab("join");
      toast.success(`${service.department.name} selected for queue entry.`);
    }
  };

  const handleDirectoryBookAppointment = (service) => {
    if (service.department?._id) {
      setApptDept(service.department._id);
      setActiveTab("appointments");
    }
  };

  const tabs = [
    { id: "dashboard", label: "Overview", icon: LayoutDashboard },
    { id: "services", label: "Campus Services", icon: Compass },
    { id: "map", label: "Campus Map", icon: MapPin },
    { id: "join", label: "Join Queue", icon: PlusCircle },
    { id: "helpdesk", label: "Requests & Help", icon: HelpCircle },
    { id: "appointments", label: "Appointments", icon: Calendar },
    { id: "history", label: "History", icon: RotateCcw },
    { id: "profile", label: "My Profile", icon: User },
  ];

  const completedCount = ticketHistory.filter((t) => t.status === "completed").length;
  const upcomingAppts = appointments.filter((a) => a.status === "booked").length;
  const progressPct =
    initialWaitingPosition > 0 && ticketInfo
      ? Math.round(
          Math.min(
            100,
            Math.max(
              8,
              ((initialWaitingPosition - (ticketInfo.waitingPosition - 1)) /
                (initialWaitingPosition || 1)) *
                100
            )
          )
        )
      : 0;

  const crowdMeta = crowdStatus
    ? CROWD_MAP[crowdStatus.crowdLevel] || CROWD_MAP.GREEN
    : null;

  return (
    <div className="flex min-h-screen bg-[var(--bg-primary)]">
      <DashboardSidebar
        title="Student Workspace"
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
              {/* ==================== TAB: OVERVIEW ==================== */}
              {activeTab === "dashboard" && (() => {
                const hour = new Date().getHours();
                const greeting =
                  hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
                const firstName = storedUser?.fullName
                  ? storedUser.fullName.split(" ")[0]
                  : "Student";
                const todayFormatted = new Date().toLocaleDateString("en-IN", {
                  weekday: "long",
                  day: "numeric",
                  month: "short",
                });
                const activeReqs = myRequests.filter((r) =>
                  ["open", "in-progress", "visit-required"].includes(r.status)
                );
                const resolvedReqsCount = myRequests.filter((r) =>
                  ["resolved", "closed"].includes(r.status)
                ).length;

                return (
                  <div className="space-y-6">
                    {/* SIGNATURE DEEP-NAVY GLASS WELCOME BANNER */}
                    <section
                      data-tour="student-welcome"
                      className="relative overflow-hidden rounded-3xl bg-[#01263A] text-white p-6 sm:p-8 shadow-[var(--shadow-lg)]"
                    >
                      <div className="cf-ambient-mesh absolute inset-0 pointer-events-none" aria-hidden="true" />
                      <div className="cf-orb absolute -top-20 -right-16 w-72 h-72 rounded-full bg-[#F36621]/20 blur-3xl pointer-events-none" aria-hidden="true" />

                      <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                        <div className="space-y-2 max-w-2xl">
                          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 backdrop-blur-sm px-3 py-1 text-[11px] font-semibold text-white/85">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#F36621]" />
                            {todayFormatted} · KIET CampusFlow Student Hub
                          </div>
                          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white">
                            {greeting}, {firstName}
                          </h1>
                          <p className="text-sm text-white/75 leading-relaxed">
                            {ticketInfo
                              ? `Token #${ticketInfo.ticketNumber} is active at ${ticketInfo.departmentName}${
                                  activeReqs.length > 0
                                    ? ` · ${activeReqs.length} service request${activeReqs.length > 1 ? "s" : ""} currently in progress.`
                                    : "."
                                }`
                              : activeReqs.length > 0
                              ? `You have ${activeReqs.length} active service request${activeReqs.length > 1 ? "s" : ""} being tracked across KIET departments.`
                              : "Discover campus services, verify document checklists, or join a live digital queue."}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setActiveTab("services")}
                          >
                            <Compass size={15} /> Browse Services
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveTab("helpdesk")}
                            className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                          >
                            <FileText size={15} /> My Requests
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setActiveTab("join")}
                            className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                          >
                            <PlusCircle size={15} /> Join Queue
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              window.dispatchEvent(new CustomEvent("open-campus-assistant"))
                            }
                            className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                          >
                            <Sparkles size={15} className="text-[#FF8A4C]" /> Assistant
                          </Button>
                        </div>
                      </div>
                    </section>

                    {/* NO-SHOW GRACE BANNER */}
                    {noShowTicket && (
                      <div className="rounded-2xl bg-[var(--status-danger)] text-white p-5 flex flex-col md:flex-row items-center justify-between gap-4 shadow-md">
                        <div className="flex items-center gap-3.5">
                          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                            <AlertTriangle size={22} />
                          </div>
                          <div>
                            <p className="font-display font-bold text-base">
                              You were marked as no-show
                            </p>
                            <p className="text-xs text-white/85">
                              Restore ticket #{noShowTicket.ticketNumber} within the 5-minute grace period.
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-lg font-bold bg-black/20 px-3.5 py-1.5 rounded-xl">
                            {Math.floor(graceTime / 60)}:
                            {String(graceTime % 60).padStart(2, "0")}
                          </span>
                          <Button
                            variant="secondary"
                            onClick={handleRestoreTicket}
                            className="!bg-white !text-red-700 !border-transparent"
                          >
                            I&apos;m Here — Restore
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* PENDING EMERGENCY BANNER */}
                    {emergencyRequested && !ticketInfo && !noShowTicket && (
                      <div className="rounded-2xl border border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-[var(--status-warning)] flex items-center justify-center shrink-0">
                            <Clock size={20} />
                          </div>
                          <div>
                            <p className="font-bold text-sm text-[var(--text-primary)]">
                              Emergency Priority Request Pending
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              Department staff are reviewing your supporting proof. Stay nearby for updates.
                            </p>
                          </div>
                        </div>
                        <Badge tone="warning" dot pulse>
                          Awaiting Approval
                        </Badge>
                      </div>
                    )}

                    {/* ASYMMETRIC PRIMARY COCKPIT: LIVE QUEUE PASS (7 COL) + SERVICE REQUESTS PULSE (5 COL) */}
                    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                      {/* LEFT 7 COLS: LIVE DIGITAL QUEUE PASS */}
                      <div data-tour="student-queue" className="xl:col-span-7 space-y-5">
                        {ticketInfo ? (
                          <Card className="overflow-hidden relative border-[#02324D]/25 dark:border-sky-400/20">
                            <div className="bg-gradient-to-br from-[#02324D] via-[#043C5B] to-[#01263A] text-white p-6 sm:p-7 relative overflow-hidden">
                              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-5">
                                <div className="space-y-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <Badge
                                      tone="orange"
                                      className="!bg-[#F36621] !text-white !border-transparent"
                                    >
                                      {ticketInfo.departmentName}
                                    </Badge>
                                    <Badge
                                      tone={ticketInfo.status === "serving" ? "success" : "info"}
                                      dot
                                      pulse
                                    >
                                      {ticketInfo.status === "serving"
                                        ? "Now Serving"
                                        : ticketInfo.status === "hold"
                                        ? "On Hold"
                                        : "In Queue"}
                                    </Badge>
                                    {ticketInfo.priority === 2 && (
                                      <Badge tone="danger">
                                        <Flame size={12} /> Priority
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-[11px] uppercase tracking-widest text-white/65 font-semibold pt-1">
                                    {ticketInfo.serviceName || "Live Digital Queue Pass"}
                                  </p>
                                  <div className="flex items-baseline gap-3">
                                    <h2 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight tabular-nums">
                                      #{ticketInfo.ticketNumber}
                                    </h2>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5 shrink-0">
                                  <div className="rounded-xl bg-white/10 border border-white/12 backdrop-blur-sm px-4 py-3 text-center min-w-[108px]">
                                    <p className="text-[10px] uppercase tracking-wider text-white/65 font-semibold">
                                      Position
                                    </p>
                                    <p className="mt-1 font-display text-2xl font-bold tabular-nums">
                                      {ticketInfo.waitingPosition === 1
                                        ? "Next"
                                        : `#${ticketInfo.waitingPosition}`}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-white/10 border border-white/12 backdrop-blur-sm px-4 py-3 text-center min-w-[108px]">
                                    <p className="text-[10px] uppercase tracking-wider text-white/65 font-semibold">
                                      Est. Wait
                                    </p>
                                    <p className="mt-1 font-display text-2xl font-bold text-[#FF8A4C] tabular-nums">
                                      ~{ticketInfo.estimatedWaitTime}m
                                    </p>
                                  </div>
                                  {ticketInfo.status === "serving" && (
                                    <div className="col-span-2 rounded-xl bg-[#F36621]/25 border border-[#F36621]/45 px-4 py-2.5 text-center">
                                      <p className="text-[10px] uppercase tracking-wider text-white/85 font-semibold">
                                        Arrival Window
                                      </p>
                                      <p className="mt-0.5 font-mono text-lg font-bold">
                                        {arrivalTimeLeft > 0
                                          ? `${Math.floor(arrivalTimeLeft / 60)}:${String(
                                              arrivalTimeLeft % 60
                                            ).padStart(2, "0")}`
                                          : "Expired"}
                                      </p>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* LIVE PROGRESS & NOW SERVING COUNTERS */}
                              <div className="mt-6 pt-5 border-t border-white/12 space-y-4">
                                <ProgressIndicator
                                  value={progressPct || (ticketInfo.waitingPosition === 1 ? 88 : 55)}
                                  label="Queue Progression"
                                  showPercent
                                  tone="orange"
                                  className="[&_span]:text-white/80"
                                />

                                {servingTickets.length > 0 && (
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="text-white/65 font-medium mr-1">
                                      Now Serving:
                                    </span>
                                    {servingTickets.map((t, idx) => (
                                      <span
                                        key={idx}
                                        className="font-mono font-bold px-2.5 py-1 rounded-lg bg-white/12 border border-white/15 text-white"
                                      >
                                        {t.ticketNumber} · Counter {idx + 1}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3 bg-[var(--surface-card)]">
                              <div className="flex flex-wrap gap-2">
                                {ticketInfo.status === "serving" && (
                                  <Button variant="navy" size="sm" onClick={handleRejoinVideoCall}>
                                    <Video size={15} /> Join Video Call
                                  </Button>
                                )}
                                {(ticketInfo.status === "waiting" ||
                                  ticketInfo.status === "hold") && (
                                  <Button
                                    size="sm"
                                    variant={ticketInfo.status === "hold" ? "primary" : "secondary"}
                                    onClick={handleToggleHold}
                                  >
                                    {ticketInfo.status === "hold" ? (
                                      <>
                                        <RotateCcw size={14} /> I&apos;m Back
                                      </>
                                    ) : (
                                      <>
                                        <Coffee size={14} /> Step Away
                                      </>
                                    )}
                                  </Button>
                                )}
                                <Button variant="dangerOutline" size="sm" onClick={handleCancelQueue}>
                                  Leave Queue
                                </Button>
                              </div>

                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setActiveTab("game")}
                              >
                                <Gamepad2 size={14} /> Queue Runner
                              </Button>
                            </div>

                            {isPaused && (
                              <div className="absolute inset-0 bg-[#02324D]/92 backdrop-blur-xs z-20 flex flex-col items-center justify-center p-6 text-center text-white">
                                <Clock size={34} className="text-[#F36621] mb-3" />
                                <h3 className="font-display text-xl font-bold">Queue Paused</h3>
                                <p className="mt-1.5 text-sm text-white/80 max-w-sm">
                                  {pauseMessage ||
                                    "Department staff are on a brief break. Your spot is preserved."}
                                </p>
                              </div>
                            )}

                            {ticketInfo.status === "hold" && (
                              <div className="absolute inset-0 bg-[#02324D]/92 backdrop-blur-xs z-20 flex flex-col items-center justify-center p-6 text-center text-white">
                                <Coffee size={34} className="text-[#F36621] mb-3" />
                                <h3 className="font-display text-xl font-bold">
                                  Ticket On Hold
                                </h3>
                                <p className="mt-1.5 text-sm text-white/80 max-w-sm">
                                  You&apos;ve stepped away. Staff will skip your token until you resume.
                                </p>
                                <Button
                                  variant="primary"
                                  className="mt-5"
                                  onClick={handleToggleHold}
                                >
                                  I&apos;m Back — Resume Queue
                                </Button>
                              </div>
                            )}
                          </Card>
                        ) : (
                          <Card className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                            <div className="flex items-start gap-4">
                              <div className="w-12 h-12 rounded-2xl bg-[var(--kiet-orange-soft)] text-[#F36621] flex items-center justify-center shrink-0">
                                <TicketIcon size={22} />
                              </div>
                              <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#F36621]">
                                  Digital Queue Ready
                                </p>
                                <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mt-0.5">
                                  Skip the physical counter line
                                </h3>
                                <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-md">
                                  Join any open KIET department queue remotely or check live service availability before visiting.
                                </p>
                              </div>
                            </div>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => setActiveTab("join")}
                              className="shrink-0"
                            >
                              Join a Queue <ArrowRight size={14} />
                            </Button>
                          </Card>
                        )}

                        {/* COMPACT VARIED KPI STRIP */}
                        <Motion.div
                          variants={staggerContainer}
                          initial="hidden"
                          animate="visible"
                          className="grid grid-cols-2 sm:grid-cols-4 gap-3.5"
                        >
                          <StatCard
                            label="Active Requests"
                            value={activeReqs.length}
                            subtext={`${myRequests.length} total filed`}
                            icon={FileText}
                            tone="orange"
                          />
                          <StatCard
                            label="Resolved"
                            value={resolvedReqsCount + completedCount}
                            subtext="Requests & visits"
                            icon={CheckCircle2}
                            tone="success"
                          />
                          <StatCard
                            label="Appointments"
                            value={upcomingAppts}
                            subtext="Scheduled visits"
                            icon={Calendar}
                            tone="info"
                          />
                          <StatCard
                            label="Badges"
                            value={badges.length}
                            subtext="Campus milestones"
                            icon={Trophy}
                            tone="navy"
                          />
                        </Motion.div>
                      </div>

                      {/* RIGHT 5 COLS: ACTIVE SERVICE REQUESTS TRACKER */}
                      <Card data-tour="student-requests" className="xl:col-span-5 overflow-hidden">
                        <CardHeader
                          title="My Service Requests"
                          description="Latest department updates & document statuses"
                          action={
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setActiveTab("helpdesk")}
                            >
                              View All <ArrowRight size={13} />
                            </Button>
                          }
                        />
                        <div className="divide-y divide-[var(--border-color)]">
                          {myRequests.length === 0 ? (
                            <div className="p-6 text-center space-y-2.5">
                              <p className="text-sm font-semibold text-[var(--text-primary)]">
                                No service requests yet
                              </p>
                              <p className="text-xs text-[var(--text-secondary)]">
                                Submit a request with Smart Department Routing to track every update here.
                              </p>
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => setActiveTab("helpdesk")}
                              >
                                Create Service Request
                              </Button>
                            </div>
                          ) : (
                            myRequests.slice(0, 4).map((req) => {
                              const stMeta =
                                REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.open;
                              return (
                                <button
                                  key={req._id}
                                  type="button"
                                  onClick={() => setActiveTab("helpdesk")}
                                  className="w-full text-left px-5 py-3.5 hover:bg-[var(--surface-hover)] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-[11px] font-bold text-[#02324D] dark:text-sky-300">
                                        {req.referenceId}
                                      </span>
                                      <span className="text-[11px] text-[var(--text-tertiary)] truncate">
                                        {req.department?.name || "Department"}
                                      </span>
                                    </div>
                                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                                      {req.subject}
                                    </p>
                                    {req.staffResponse && (
                                      <p className="text-xs text-[var(--text-secondary)] line-clamp-1">
                                        {req.staffResponse}
                                      </p>
                                    )}
                                  </div>
                                  <Badge tone={stMeta.tone} className="shrink-0 mt-0.5">
                                    {stMeta.label}
                                  </Badge>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </Card>
                    </div>

                    {/* SECONDARY ASYMMETRIC ROW: LIVE SERVICES (7 COL) + CROWD & AI ASSISTANT (5 COL) */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      {/* CAMPUS SERVICES LIVE AVAILABILITY */}
                      <Card className="lg:col-span-7 overflow-hidden">
                        <CardHeader
                          title="Campus Services & Live Availability"
                          description="Check operating status and document checklists before you visit"
                          action={
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setActiveTab("services")}
                            >
                              Explore Directory <ArrowRight size={13} />
                            </Button>
                          }
                        />
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {featuredServices.length === 0 ? (
                            <p className="col-span-2 text-xs text-[var(--text-secondary)] py-4 text-center">
                              Open Campus Services to explore available KIET department workflows.
                            </p>
                          ) : (
                            featuredServices.map((svc) => {
                              const avail =
                                AVAILABILITY_META[svc.liveAvailability?.status] ||
                                AVAILABILITY_META["not-updated"];
                              return (
                                <button
                                  key={svc._id}
                                  type="button"
                                  onClick={() => setActiveTab("services")}
                                  className="text-left rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] hover:border-[#F36621]/50 hover:bg-[var(--surface-hover)] p-4 transition-all space-y-2 cursor-pointer"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11px] font-semibold text-[var(--text-secondary)] truncate">
                                      {svc.department?.name}
                                    </span>
                                    <Badge tone={avail.tone} dot={avail.dot} pulse={avail.pulse}>
                                      {avail.label}
                                    </Badge>
                                  </div>
                                  <p className="text-sm font-bold text-[var(--text-primary)] truncate">
                                    {svc.name}
                                  </p>
                                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                                    {svc.shortDescription || "View required documents & counter details."}
                                  </p>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </Card>

                      {/* CROWD PULSE + AI CAMPUS ASSISTANT */}
                      <div className="lg:col-span-5 space-y-5">
                        <Card className="overflow-hidden">
                          <CardHeader
                            title="Live Crowd Pulse"
                            description="Real-time department wait check"
                            action={
                              <Radio size={15} className="text-[#F36621]" aria-hidden="true" />
                            }
                          />
                          <div className="p-5 space-y-4">
                            <select
                              className="cf-input text-sm"
                              value={statusDept}
                              onChange={(e) => setStatusDept(e.target.value)}
                              aria-label="Select department to check crowd status"
                            >
                              <option value="">Select department…</option>
                              {departments.map((d) => (
                                <option key={d._id} value={d._id}>
                                  {d.name}
                                </option>
                              ))}
                            </select>

                            {crowdStatus && crowdMeta ? (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-[var(--text-secondary)]">
                                    Traffic Level
                                  </span>
                                  <Badge tone={crowdMeta.tone}>{crowdMeta.label}</Badge>
                                </div>
                                <div className="h-2 rounded-full bg-[var(--bg-secondary)] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${crowdMeta.bar}`}
                                    style={{ width: crowdMeta.pct }}
                                  />
                                </div>
                                <div className="grid grid-cols-2 gap-3 pt-1">
                                  <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 text-center">
                                    <p className="text-[11px] text-[var(--text-secondary)] font-semibold">
                                      Waiting
                                    </p>
                                    <p className="font-display text-lg font-bold text-[var(--text-primary)] tabular-nums">
                                      {crowdStatus.queueLength ?? 0}
                                    </p>
                                  </div>
                                  <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 text-center">
                                    <p className="text-[11px] text-[var(--text-secondary)] font-semibold">
                                      Est. Wait
                                    </p>
                                    <p className="font-display text-lg font-bold text-[#F36621] tabular-nums">
                                      {crowdStatus.estimatedWaitTime ?? 0}m
                                    </p>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs text-[var(--text-tertiary)] text-center py-3">
                                Choose a department to inspect real-time queue length and ETA.
                              </p>
                            )}
                          </div>
                        </Card>

                        {/* GLASS AI ASSISTANT LAUNCH CARD */}
                        <GlassCard variant="navy" className="p-5 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <Sparkles size={16} className="text-[#FF8A4C]" aria-hidden="true" />
                              <h3 className="font-display text-sm font-bold text-white">
                                AI Campus Assistant
                              </h3>
                            </div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/75">
                              Live Context
                            </span>
                          </div>
                          <p className="text-xs text-white/75 leading-relaxed">
                            Ask about required documents, live service availability, department routing, or your active requests.
                          </p>
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() =>
                              window.dispatchEvent(new CustomEvent("open-campus-assistant"))
                            }
                            className="w-full"
                          >
                            <MessageSquare size={14} /> Open Campus Assistant
                          </Button>
                        </GlassCard>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ==================== TAB: JOIN QUEUE ==================== */}
              {activeTab === "join" && (
                <div data-tour="student-join-queue" className="space-y-6">
                  <PageHeader
                    eyebrow="Campus Services"
                    title="Join a Department Queue"
                    description="Select an active KIET department to inspect hourly traffic and receive your digital token."
                  />

                  <Card className="p-6">
                    {departments.length === 0 ? (
                      <EmptyState
                        icon={Users}
                        title="No active departments available"
                        description="Departments will appear here once opened by administration."
                      />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {departments.map((dept) => {
                          const selected = joinDept === dept._id;
                          return (
                            <button
                              key={dept._id}
                              type="button"
                              onClick={() => setJoinDept(dept._id)}
                              className={`text-left p-5 rounded-xl border transition-all cursor-pointer ${
                                selected
                                  ? "border-[#F36621] bg-[var(--kiet-orange-soft)] ring-2 ring-[#F36621]/20"
                                  : "border-[var(--border-color)] bg-[var(--surface-card)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                                  {dept.name}
                                </h3>
                                {selected && (
                                  <CheckCircle2
                                    size={18}
                                    className="text-[#F36621] shrink-0"
                                  />
                                )}
                              </div>
                              <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                                {dept.description || "Campus service counter"}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* TRAFFIC FORECAST CHART */}
                    {joinDept && chartData.length > 0 && (
                      <div className="mt-8 pt-6 border-t border-[var(--border-color)]">
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
                            <TrendingUp size={15} className="text-[#F36621]" />
                            Historical Hourly Traffic (8 AM – 6 PM)
                          </h4>
                          <span className="text-xs text-[var(--text-tertiary)]">
                            Green bars indicate quieter hours
                          </span>
                        </div>
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                              <XAxis dataKey="display" tickLine={false} axisLine={false} />
                              <YAxis hide allowDecimals={false} />
                              <Tooltip
                                cursor={{ fill: "var(--surface-hover)" }}
                                contentStyle={{
                                  backgroundColor: "var(--chart-tooltip-bg)",
                                  border: "1px solid var(--border-color)",
                                  borderRadius: "10px",
                                  fontSize: "12px",
                                }}
                              />
                              <Bar dataKey="count" radius={[5, 5, 0, 0]} name="Tickets">
                                {chartData.map((entry, index) => {
                                  const max = Math.max(...chartData.map((d) => d.count), 1);
                                  const ratio = entry.count / max;
                                  return (
                                    <Cell
                                      key={index}
                                      fill={
                                        ratio > 0.7
                                          ? "#DC2626"
                                          : ratio > 0.35
                                          ? "#F36621"
                                          : "#059669"
                                      }
                                    />
                                  );
                                })}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {/* ACTION FOOTER */}
                    <div className="mt-8 pt-6 border-t border-[var(--border-color)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                      <button
                        type="button"
                        onClick={() => setShowEmergencyForm(true)}
                        className="inline-flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-left hover:opacity-90 transition-opacity cursor-pointer"
                      >
                        <AlertTriangle
                          size={18}
                          className="text-[var(--status-danger)] shrink-0"
                        />
                        <div>
                          <p className="text-xs font-bold text-[var(--status-danger)]">
                            Urgent Campus Need?
                          </p>
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            Request priority assistance with proof
                          </p>
                        </div>
                      </button>

                      <Button
                        variant="primary"
                        size="lg"
                        onClick={handleJoinQueue}
                        disabled={!joinDept || Boolean(ticketInfo) || !queueOpen}
                      >
                        {ticketInfo
                          ? "Already in a Queue"
                          : !queueOpen
                          ? "Queue Closed"
                          : "Join Queue Now"}
                      </Button>
                    </div>
                  </Card>
                </div>
              )}

              {/* ==================== TAB: CAMPUS MAP ==================== */}
              {activeTab === "map" && (
                <CampusLiveMap
                  onJoinDepartment={(deptId) => {
                    if (deptId) setJoinDept(deptId);
                    setActiveTab("join");
                  }}
                  onOpenServices={() => setActiveTab("services")}
                />
              )}

              {/* ==================== TAB: CAMPUS SERVICES ==================== */}
              {activeTab === "services" && (
                <div data-tour="services-directory">
                  <CampusServiceDirectory
                    departments={departments}
                    onSubmitRequest={handleDirectorySubmitRequest}
                    onJoinQueue={handleDirectoryJoinQueue}
                    onBookAppointment={handleDirectoryBookAppointment}
                  />
                </div>
              )}

              {/* ==================== TAB: HELPDESK ==================== */}
              {activeTab === "helpdesk" && (
                <div data-tour="student-helpdesk">
                  <PageHeader
                    eyebrow="Service Requests & Self-Service"
                    title="Student Helpdesk"
                    description="Submit and track department service requests or resolve common issues online."
                  />
                  <StudentHelpdesk
                    key={prefillRequest?.nonce || "default"}
                    departments={departments}
                    onJoinDepartment={handleHelpdeskDepartment}
                    prefillRequest={prefillRequest}
                    onPrefillConsumed={() => {}}
                  />
                </div>
              )}

              {/* ==================== TAB: APPOINTMENTS ==================== */}
              {activeTab === "appointments" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Scheduled Visits"
                    title="Appointments"
                    description="Book a 30-minute slot in advance or review your upcoming department visits."
                  />

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <Card className="lg:col-span-6 p-6">
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)] mb-5">
                        Book a Time Slot
                      </h3>
                      <form onSubmit={handleBookAppointment} className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                            Department
                          </label>
                          <select
                            className="cf-input"
                            required
                            value={apptDept}
                            onChange={(e) => setApptDept(e.target.value)}
                          >
                            <option value="">Select department…</option>
                            {departments.map((d) => (
                              <option key={d._id} value={d._id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                            Date
                          </label>
                          <input
                            type="date"
                            className="cf-input"
                            required
                            min={new Date().toISOString().split("T")[0]}
                            value={apptDate}
                            onChange={(e) => setApptDate(e.target.value)}
                          />
                        </div>

                        {apptDept && apptDate && (
                          <div>
                            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                              Available Slots
                            </label>
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                              {availableSlots.map((slot) => (
                                <button
                                  key={slot.time}
                                  type="button"
                                  disabled={!slot.available}
                                  onClick={() => setApptTime(slot.time)}
                                  className={`py-2 px-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                                    apptTime === slot.time
                                      ? "bg-[#F36621] text-white border-[#F36621]"
                                      : slot.available
                                      ? "bg-[var(--surface-card)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-[#F36621]"
                                      : "opacity-40 cursor-not-allowed bg-[var(--bg-secondary)] border-[var(--border-color)]"
                                  }`}
                                >
                                  {slot.time}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                            Purpose of Visit
                          </label>
                          <textarea
                            className="cf-input resize-none"
                            rows={3}
                            required
                            placeholder="Briefly describe the reason for your visit…"
                            value={apptPurpose}
                            onChange={(e) => setApptPurpose(e.target.value)}
                          />
                        </div>

                        <Button
                          type="submit"
                          variant="primary"
                          className="w-full"
                          disabled={!apptTime}
                        >
                          Confirm Appointment
                        </Button>
                      </form>
                    </Card>

                    <div className="lg:col-span-6 space-y-4">
                      <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                        My Scheduled Visits ({appointments.length})
                      </h3>
                      {appointments.length === 0 ? (
                        <EmptyState
                          icon={Calendar}
                          title="No scheduled appointments"
                          description="Book a time slot on the left to schedule your next campus department visit."
                        />
                      ) : (
                        appointments.map((appt) => (
                          <Card key={appt._id} className="p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h4 className="font-semibold text-[var(--text-primary)]">
                                  {appt.department?.name}
                                </h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                  {new Date(appt.appointmentDate).toLocaleDateString()} at{" "}
                                  {appt.timeSlot}
                                </p>
                              </div>
                              <Badge
                                tone={
                                  appt.status === "booked"
                                    ? "success"
                                    : appt.status === "checked-in"
                                    ? "info"
                                    : "danger"
                                }
                                className="capitalize"
                              >
                                {appt.status}
                              </Badge>
                            </div>
                            <p className="mt-3 text-sm text-[var(--text-secondary)]">
                              {appt.purpose}
                            </p>
                            {appt.status === "booked" && (
                              <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex justify-end">
                                <Button
                                  variant="dangerOutline"
                                  size="sm"
                                  onClick={() => handleCancelAppointment(appt._id)}
                                >
                                  Cancel Appointment
                                </Button>
                              </div>
                            )}
                          </Card>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ==================== TAB: GAME ==================== */}
              {activeTab === "game" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="While You Wait"
                    title="Queue Runner"
                    description="Pass the time while your live ticket updates in the background."
                    actions={
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setActiveTab("dashboard")}
                      >
                        Back to Overview
                      </Button>
                    }
                  />
                  <div className="py-6">
                    <QueueRunner
                      onGameEnd={() => setActiveTab("dashboard")}
                      onBadgeEarned={(badgeName) => {
                        setBadges((prev) =>
                          prev.find((b) => b.name === badgeName)
                            ? prev
                            : [...prev, { name: badgeName, icon: Trophy, tone: "orange" }]
                        );
                      }}
                    />
                  </div>
                </div>
              )}

              {/* ==================== TAB: HISTORY ==================== */}
              {activeTab === "history" && (
                <div className="space-y-6">
                  <PageHeader
                    eyebrow="Records"
                    title="Service & Emergency History"
                    description="Review your past campus queue visits and submit feedback on completed tickets."
                  />

                  <Card className="overflow-hidden">
                    <CardHeader title="Queue Ticket History" />
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Ticket</th>
                            <th>Department</th>
                            <th>Status</th>
                            <th>Date</th>
                            <th className="text-right">Feedback</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ticketHistory.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="text-center py-8 text-[var(--text-secondary)]"
                              >
                                No past tickets recorded yet.
                              </td>
                            </tr>
                          ) : (
                            ticketHistory.map((t) => (
                              <tr key={t._id}>
                                <td className="font-semibold">{t.ticketNumber}</td>
                                <td>{t.department}</td>
                                <td>
                                  <Badge
                                    tone={t.status === "completed" ? "success" : "danger"}
                                    className="capitalize"
                                  >
                                    {t.status}
                                  </Badge>
                                </td>
                                <td className="text-[var(--text-secondary)]">
                                  {new Date(t.joinedAt).toLocaleDateString()}
                                </td>
                                <td className="text-right">
                                  {t.status === "completed" && !t.feedbackSubmitted ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setFeedbackTicketId(t._id)}
                                      className="!text-[#F36621]"
                                    >
                                      Leave Review
                                    </Button>
                                  ) : t.feedbackSubmitted ? (
                                    <Badge tone="neutral">Reviewed</Badge>
                                  ) : (
                                    <span className="text-xs text-[var(--text-tertiary)]">—</span>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>

                  <Card className="overflow-hidden">
                    <CardHeader title="Emergency Priority Requests" />
                    <div className="overflow-x-auto">
                      <table className="cf-table">
                        <thead>
                          <tr>
                            <th>Reason</th>
                            <th>Department</th>
                            <th>Status</th>
                            <th>Date</th>
                            <th className="text-right">Proof</th>
                          </tr>
                        </thead>
                        <tbody>
                          {emergencyHistory.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="text-center py-8 text-[var(--text-secondary)]"
                              >
                                No emergency requests submitted.
                              </td>
                            </tr>
                          ) : (
                            emergencyHistory.map((e) => (
                              <tr key={e._id}>
                                <td className="max-w-xs truncate font-medium">{e.reason}</td>
                                <td>{e.department?.name || "N/A"}</td>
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
                                <td className="text-[var(--text-secondary)]">
                                  {new Date(e.createdAt).toLocaleDateString()}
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
                                      className="text-xs font-semibold text-[#F36621] hover:underline"
                                    >
                                      View File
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
            </Motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* FEEDBACK MODAL */}
      {feedbackTicketId && (
        <FeedbackModal
          ticketId={feedbackTicketId}
          onClose={() => setFeedbackTicketId(null)}
          onSubmit={handleSubmitFeedback}
        />
      )}

      {/* EMERGENCY REQUEST MODAL */}
      <Modal
        open={showEmergencyForm}
        onClose={() => setShowEmergencyForm(false)}
        title="Request Priority Assistance"
        description="Provide a clear reason and upload supporting proof (JPEG, PNG, or PDF, max 5 MB)."
      >
        <form onSubmit={handleSubmitEmergencyForm} className="space-y-4">
          {!joinDept && !myDepartmentId && (
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Department
              </label>
              <select
                className="cf-input"
                required
                value={joinDept}
                onChange={(e) => setJoinDept(e.target.value)}
              >
                <option value="">Select department…</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Reason for priority request
            </label>
            <textarea
              className="cf-input resize-none"
              rows={3}
              required
              placeholder="Explain why you require urgent assistance…"
              value={emergencyReason}
              onChange={(e) => setEmergencyReason(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
              Supporting proof (JPEG, PNG, or PDF)
            </label>
            <input
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              required
              onChange={(e) => setEmergencyProof(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[var(--text-secondary)] file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#02324D] file:text-white hover:file:bg-[#0A4668] cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button variant="secondary" onClick={() => setShowEmergencyForm(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger">
              Submit Priority Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* SELF-SERVICE DEFLECTION MODAL */}
      <Modal
        open={showDeflection}
        onClose={() => setShowDeflection(false)}
        title={deflectionContent?.title}
        description={deflectionContent?.advice}
        maxWidth="max-w-md"
      >
        <div className="space-y-3">
          <Button
            variant="navy"
            className="w-full"
            onClick={() => {
              setShowDeflection(false);
              setActiveTab("helpdesk");
            }}
          >
            <HelpCircle size={16} /> Open Student Self-Service Help
          </Button>
          <div className="flex gap-2.5 pt-2">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => setShowDeflection(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => {
                setShowDeflection(false);
                executeJoinQueue();
              }}
            >
              Join Queue Anyway
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
