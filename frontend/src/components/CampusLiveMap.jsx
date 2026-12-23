import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import {
  MapPin,
  Users,
  Clock,
  Radio,
  ArrowRight,
  Compass,
  Tv,
  RefreshCcw,
  Building2,
} from "lucide-react";
import api from "../services/api";
import { socket } from "../services/socket";
import { Badge, Button, Card } from "./ui";

/**
 * Architectural KIET Campus building layout coordinates (SVG 960 x 540 viewBox).
 * Automatically maps live MongoDB departments onto campus blocks with fallback slots.
 */
const BUILDING_SLOTS = [
  {
    id: "admin",
    match: /academic|registrar|admin/i,
    blockLabel: "Block A · Admin & Academic",
    x: 110,
    y: 95,
    w: 220,
    h: 112,
    floor: "Ground Floor, Wing A",
  },
  {
    id: "accounts",
    match: /account|finance|fee/i,
    blockLabel: "Block B · Accounts & Finance",
    x: 375,
    y: 78,
    w: 225,
    h: 112,
    floor: "Ground Floor, Counter 1–3",
  },
  {
    id: "exam",
    match: /exam|evaluation|result/i,
    blockLabel: "Block C · Examination Cell",
    x: 648,
    y: 95,
    w: 215,
    h: 112,
    floor: "First Floor, Exam Wing",
  },
  {
    id: "library",
    match: /library|book/i,
    blockLabel: "Central Library Complex",
    x: 115,
    y: 315,
    w: 225,
    h: 118,
    floor: "Central Knowledge Block",
  },
  {
    id: "placement",
    match: /placement|training|t&p|career/i,
    blockLabel: "CRPC · Training & Placement",
    x: 382,
    y: 325,
    w: 220,
    h: 114,
    floor: "Second Floor, CRPC Wing",
  },
  {
    id: "welfare",
    match: /welfare|student|grievance|help|it|erp/i,
    blockLabel: "Student Welfare & Helpdesk",
    x: 648,
    y: 315,
    w: 215,
    h: 118,
    floor: "Student Activity Centre",
  },
];

function getCrowdTone(counter) {
  if (!counter || !counter.isOpen) {
    return {
      label: "Closed",
      fill: "#475569",
      stroke: "#94A3B8",
      glow: "rgba(148,163,184,0.22)",
      badge: "neutral",
    };
  }
  if (counter.isPaused) {
    return {
      label: "Paused",
      fill: "#B45309",
      stroke: "#FBBF24",
      glow: "rgba(251,191,36,0.3)",
      badge: "warning",
    };
  }
  if (counter.waitingCount >= 6) {
    return {
      label: "Busy",
      fill: "#B91C1C",
      stroke: "#F87171",
      glow: "rgba(248,113,113,0.38)",
      badge: "danger",
    };
  }
  if (counter.waitingCount >= 3) {
    return {
      label: "Moderate",
      fill: "#C2410C",
      stroke: "#FB923C",
      glow: "rgba(251,146,60,0.34)",
      badge: "warning",
    };
  }
  return {
    label: "Quiet",
    fill: "#047857",
    stroke: "#34D399",
    glow: "rgba(52,211,153,0.34)",
    badge: "success",
  };
}

export default function CampusLiveMap({ onJoinDepartment, onOpenServices }) {
  const navigate = useNavigate();
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDeptId, setSelectedDeptId] = useState(null);

  const fetchBoard = useCallback(async () => {
    try {
      const res = await api.get("/services/display-board");
      if (res?.data) setBoard(res.data);
    } catch (err) {
      console.error("Campus map fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    const timer = window.setInterval(fetchBoard, 15000);
    socket.emit("join_services_directory");
    const refresh = () => fetchBoard();
    socket.on("ticket_called", refresh);
    socket.on("ticket_completed", refresh);
    socket.on("ticket_joined", refresh);
    socket.on("service_availability_updated", refresh);
    return () => {
      window.clearInterval(timer);
      socket.off("ticket_called", refresh);
      socket.off("ticket_completed", refresh);
      socket.off("ticket_joined", refresh);
      socket.off("service_availability_updated", refresh);
    };
  }, [fetchBoard]);

  // Pair live MongoDB departments with visual campus building slots
  const buildings = useMemo(() => {
    const counters = board?.counters || [];
    const usedIds = new Set();
    const mapped = BUILDING_SLOTS.map((slot) => {
      const match = counters.find(
        (c) => !usedIds.has(c.departmentId) && slot.match.test(c.departmentName)
      );
      if (match) usedIds.add(match.departmentId);
      return { ...slot, counter: match || null };
    });

    // Fill any remaining unmapped slots with leftover live departments
    const remaining = counters.filter((c) => !usedIds.has(c.departmentId));
    for (const item of mapped) {
      if (!item.counter && remaining.length > 0) {
        item.counter = remaining.shift();
      }
    }
    return mapped;
  }, [board]);

  const activeBuilding = useMemo(() => {
    if (selectedDeptId) {
      const found = buildings.find(
        (b) => b.counter?.departmentId === selectedDeptId || b.id === selectedDeptId
      );
      if (found) return found;
    }
    return buildings.find((b) => b.counter) || buildings[0];
  }, [buildings, selectedDeptId]);

  const handleJoinClick = (deptId) => {
    if (onJoinDepartment) {
      onJoinDepartment(deptId);
      return;
    }
    const token = localStorage.getItem("token");
    navigate(token ? "/student" : "/login", { state: { tab: "join", deptId } });
  };

  const handleServicesClick = () => {
    if (onOpenServices) {
      onOpenServices();
      return;
    }
    const token = localStorage.getItem("token");
    navigate(token ? "/student" : "/login", { state: { tab: "services" } });
  };

  return (
    <div className="space-y-6">
      {/* HEADER BAR */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#F36621] flex items-center gap-1.5">
            <Radio size={12} className="animate-pulse" /> Real-Time Spatial Crowd Map
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight mt-0.5">
            KIET Live Campus Navigator
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Click any campus block to inspect live queue tokens, wait times, and open services before walking over.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={fetchBoard} loading={loading}>
            <RefreshCcw size={14} /> Refresh
          </Button>
          <Button size="sm" variant="navy" onClick={() => navigate("/display")}>
            <Tv size={14} /> Live TV Board
          </Button>
        </div>
      </div>

      {/* LEGEND */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">Live Crowd Heat:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Quiet (0–2 waiting)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-400" /> Moderate (3–5 waiting)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-400" /> Busy (6+ waiting)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Closed / Unassigned
        </span>
      </div>

      {/* MAP + LIVE INSPECTOR GRID */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* INTERACTIVE SVG CAMPUS MAP */}
        <Card className="xl:col-span-8 p-3 sm:p-4 bg-[#021C2E] border-[#0A4668]/60 overflow-hidden">
          <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-[#032338]">
            <svg
              viewBox="0 0 960 540"
              className="w-full h-full select-none"
              role="img"
              aria-label="Interactive KIET Campus Service Map"
            >
              <defs>
                <pattern id="campus-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                  <path
                    d="M 32 0 L 0 0 0 32"
                    fill="none"
                    stroke="rgba(255,255,255,0.04)"
                    strokeWidth="1"
                  />
                </pattern>
                <radialGradient id="central-lawn" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#065F46" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#022C22" stopOpacity="0.15" />
                </radialGradient>
              </defs>

              {/* Background blueprint grid */}
              <rect width="960" height="540" fill="url(#campus-grid)" />

              {/* Campus Main Roads & Walkways */}
              <path
                d="M 60 262 L 900 262"
                stroke="rgba(148,163,184,0.22)"
                strokeWidth="26"
                strokeLinecap="round"
              />
              <path
                d="M 60 262 L 900 262"
                stroke="rgba(243,102,33,0.35)"
                strokeWidth="2"
                strokeDasharray="10 10"
              />
              <path
                d="M 488 50 L 488 495"
                stroke="rgba(148,163,184,0.18)"
                strokeWidth="20"
                strokeLinecap="round"
              />

              {/* Central Green Quadrangle */}
              <ellipse cx="488" cy="262" rx="95" ry="38" fill="url(#central-lawn)" stroke="rgba(52,211,153,0.3)" strokeWidth="1.5" />
              <text
                x="488"
                y="266"
                textAnchor="middle"
                fill="rgba(255,255,255,0.72)"
                fontSize="11"
                fontWeight="700"
                letterSpacing="1.6"
              >
                KIET CENTRAL QUAD
              </text>

              {/* Main Campus Gate */}
              <rect x="430" y="488" width="116" height="30" rx="8" fill="#02324D" stroke="#F36621" strokeWidth="1.5" />
              <text x="488" y="507" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">
                MAIN GATE · NH-58
              </text>

              {/* INTERACTIVE CAMPUS BUILDINGS */}
              {buildings.map((b) => {
                const tone = getCrowdTone(b.counter);
                const isSelected =
                  activeBuilding &&
                  (activeBuilding.id === b.id ||
                    (b.counter && activeBuilding.counter?.departmentId === b.counter.departmentId));
                const servingToken = b.counter?.serving?.[0]?.ticketNumber;
                const waiting = b.counter?.waitingCount ?? 0;

                return (
                  <g
                    key={b.id}
                    onClick={() => setSelectedDeptId(b.counter?.departmentId || b.id)}
                    className="cursor-pointer group"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedDeptId(b.counter?.departmentId || b.id);
                      }
                    }}
                  >
                    {/* Live Crowd Heat Aura */}
                    <rect
                      x={b.x - 7}
                      y={b.y - 7}
                      width={b.w + 14}
                      height={b.h + 14}
                      rx="20"
                      fill={tone.glow}
                      opacity={isSelected ? 1 : 0.65}
                    />

                    {/* Building Footprint */}
                    <rect
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      rx="16"
                      fill="#042E47"
                      stroke={isSelected ? "#F36621" : tone.stroke}
                      strokeWidth={isSelected ? "3.2" : "1.8"}
                    />

                    {/* Top status bar */}
                    <circle cx={b.x + 18} cy={b.y + 22} r="5" fill={tone.stroke} />
                    <text
                      x={b.x + 30}
                      y={b.y + 26}
                      fill={tone.stroke}
                      fontSize="10"
                      fontWeight="700"
                      letterSpacing="0.8"
                    >
                      {tone.label.toUpperCase()}
                    </text>

                    {/* Waiting pill */}
                    <rect
                      x={b.x + b.w - 74}
                      y={b.y + 11}
                      width="62"
                      height="21"
                      rx="10"
                      fill="rgba(255,255,255,0.1)"
                    />
                    <text
                      x={b.x + b.w - 43}
                      y={b.y + 25}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="10"
                      fontWeight="700"
                    >
                      {waiting} wait
                    </text>

                    {/* Department / Block Title */}
                    <text
                      x={b.x + 16}
                      y={b.y + 56}
                      fill="#FFFFFF"
                      fontSize="13.5"
                      fontWeight="800"
                    >
                      {(b.counter?.departmentName || b.blockLabel).slice(0, 24)}
                    </text>
                    <text
                      x={b.x + 16}
                      y={b.y + 74}
                      fill="rgba(255,255,255,0.62)"
                      fontSize="10.5"
                    >
                      {b.floor}
                    </text>

                    {/* Now Serving Chip */}
                    <rect
                      x={b.x + 16}
                      y={b.y + 84}
                      width={b.w - 32}
                      height="20"
                      rx="6"
                      fill={servingToken ? "rgba(243,102,33,0.22)" : "rgba(255,255,255,0.06)"}
                    />
                    <text
                      x={b.x + 24}
                      y={b.y + 98}
                      fill={servingToken ? "#FF9E6B" : "rgba(255,255,255,0.5)"}
                      fontSize="10"
                      fontWeight="700"
                    >
                      {servingToken
                        ? `NOW SERVING #${servingToken}`
                        : "COUNTER READY · NO WAIT"}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </Card>

        {/* RIGHT: LIVE BUILDING INSPECTOR PANEL */}
        <Motion.div
          key={activeBuilding?.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="xl:col-span-4"
        >
          <Card className="p-5 sm:p-6 space-y-5 border-[#02324D]/25 dark:border-sky-400/25">
            {activeBuilding ? (() => {
              const c = activeBuilding.counter;
              const tone = getCrowdTone(c);
              return (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#F36621]">
                        <MapPin size={12} /> {activeBuilding.floor}
                      </span>
                      <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)] mt-1">
                        {c?.departmentName || activeBuilding.blockLabel}
                      </h3>
                    </div>
                    <Badge tone={tone.badge} dot>
                      {tone.label}
                    </Badge>
                  </div>

                  {/* LIVE METRICS */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                        Serving
                      </p>
                      <p className="font-mono text-base font-extrabold text-[#F36621] mt-1">
                        {c?.serving?.[0]?.ticketNumber ? `#${c.serving[0].ticketNumber}` : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                        Waiting
                      </p>
                      <p className="font-display text-base font-extrabold text-[var(--text-primary)] mt-1">
                        {c?.waitingCount ?? 0}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--surface-subtle)] border border-[var(--border-color)] p-3 text-center">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-tertiary)]">
                        Est. Wait
                      </p>
                      <p className="font-display text-base font-extrabold text-[var(--text-primary)] mt-1">
                        ~{(c?.waitingCount ?? 0) * (c?.avgServiceTime || 5)}m
                      </p>
                    </div>
                  </div>

                  {/* SERVICES IN THIS BUILDING */}
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-2 flex items-center gap-1.5">
                      <Building2 size={13} className="text-[#02324D] dark:text-sky-300" />
                      Services at this Block ({c?.services?.length || 0})
                    </p>
                    {c?.services?.length > 0 ? (
                      <div className="space-y-1.5">
                        {c.services.slice(0, 5).map((svc) => (
                          <div
                            key={svc.name}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-xs"
                          >
                            <span className="font-medium text-[var(--text-primary)] truncate">
                              {svc.name}
                            </span>
                            <Badge
                              tone={
                                svc.status === "available"
                                  ? "success"
                                  : svc.status === "busy" || svc.status === "limited-capacity"
                                    ? "warning"
                                    : svc.status === "closed" || svc.status === "temporarily-unavailable"
                                      ? "danger"
                                      : "neutral"
                              }
                            >
                              {svc.status.replace(/-/g, " ")}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[var(--text-secondary)]">
                        No active services currently listed for this building.
                      </p>
                    )}
                  </div>

                  {/* ACTIONS */}
                  <div className="pt-2 border-t border-[var(--border-color)] flex flex-col gap-2">
                    {c && (
                      <Button
                        variant="primary"
                        onClick={() => handleJoinClick(c.departmentId)}
                        className="w-full"
                      >
                        <Users size={15} /> Join {c.departmentName} Queue
                        <ArrowRight size={14} />
                      </Button>
                    )}
                    <Button variant="secondary" onClick={handleServicesClick} className="w-full">
                      <Compass size={15} /> View Document Checklists
                    </Button>
                  </div>

                  <p className="text-[11px] text-[var(--text-tertiary)] flex items-center gap-1">
                    <Clock size={11} /> Live synced via Socket.IO &amp; MongoDB
                  </p>
                </>
              );
            })() : null}
          </Card>
        </Motion.div>
      </div>
    </div>
  );
}
