import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import {
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RefreshCcw,
  Radio,
  Users,
  Clock,
  ArrowLeft,
  Sparkles,
} from "lucide-react";
import api from "../services/api";
import { socket } from "../services/socket";

const STATUS_DOT = {
  available: "bg-emerald-400",
  busy: "bg-amber-400",
  "limited-capacity": "bg-orange-400",
  "temporarily-unavailable": "bg-red-400",
  closed: "bg-slate-400",
  "not-updated": "bg-slate-500",
};

function announceToken(ticketNumber, departmentName) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      `Token ${String(ticketNumber).split("").join(" ")}, please proceed to ${departmentName}.`
    );
    utterance.rate = 0.96;
    utterance.pitch = 1.02;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

export default function DisplayBoard() {
  const [board, setBoard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [recentCall, setRecentCall] = useState(null);
  const prevServingRef = useRef(new Set());
  const soundRef = useRef(false);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const fetchBoard = useCallback(async () => {
    try {
      const res = await api.get("/services/display-board");
      const data = res?.data;
      if (data && Array.isArray(data.counters)) {
        // Detect newly called tokens for live announcement
        const nextSet = new Set();
        for (const c of data.counters) {
          for (const s of c.serving || []) {
            const key = `${c.departmentId}:${s.ticketNumber}`;
            nextSet.add(key);
            if (prevServingRef.current.size > 0 && !prevServingRef.current.has(key)) {
              setRecentCall({
                ticketNumber: s.ticketNumber,
                departmentName: c.departmentName,
                at: Date.now(),
              });
              if (soundRef.current) {
                announceToken(s.ticketNumber, c.departmentName);
              }
            }
          }
        }
        prevServingRef.current = nextSet;
        setBoard(data);
      }
    } catch (err) {
      console.error("Display board fetch failed:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    const poll = window.setInterval(fetchBoard, 10000);
    const clock = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(clock);
    };
  }, [fetchBoard]);

  // Real-time Socket.IO triggers
  useEffect(() => {
    socket.emit("join_services_directory");
    const refresh = () => fetchBoard();
    socket.on("ticket_called", refresh);
    socket.on("ticket_completed", refresh);
    socket.on("ticket_joined", refresh);
    socket.on("service_availability_updated", refresh);
    return () => {
      socket.off("ticket_called", refresh);
      socket.off("ticket_completed", refresh);
      socket.off("ticket_joined", refresh);
      socket.off("service_availability_updated", refresh);
    };
  }, [fetchBoard]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const counters = board?.counters || [];
  const summary = board?.summary || { activeDepartments: 0, totalServing: 0, totalWaiting: 0 };

  return (
    <div className="min-h-screen bg-[#011827] text-white flex flex-col">
      {/* TOP KIOSK HEADER */}
      <header className="bg-[#02324D] border-b border-white/10 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="bg-white rounded-xl px-2.5 py-1.5 shadow-sm">
            <img
              src="/assets/kiet-university-logo.jpg"
              alt="KIET Deemed to be University"
              className="h-8 w-auto object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight">
                KIET CampusFlow · Live Waiting Hall Board
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold uppercase tracking-wider">
                <Radio size={12} className="animate-pulse" /> Live
              </span>
            </div>
            <p className="text-xs text-white/70 mt-0.5">
              KIET Deemed to be University, Ghaziabad · Real-Time Counter &amp; Service Status
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="text-right pr-2 border-r border-white/15 hidden sm:block">
            <p className="font-mono text-xl font-bold tabular-nums leading-none">
              {now.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </p>
            <p className="text-[11px] text-white/65 mt-1">
              {now.toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              soundEnabled
                ? "bg-[#F36621] border-[#F36621] text-white"
                : "bg-white/10 border-white/15 text-white/85 hover:bg-white/15"
            }`}
            title="Toggle voice counter announcements"
          >
            {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            <span className="hidden md:inline">
              {soundEnabled ? "Voice Chime ON" : "Voice Chime OFF"}
            </span>
          </button>

          <button
            type="button"
            onClick={fetchBoard}
            className="p-2 rounded-xl bg-white/10 border border-white/15 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
            title="Refresh now"
            aria-label="Refresh display board"
          >
            <RefreshCcw size={15} />
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-2 rounded-xl bg-white/10 border border-white/15 text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-semibold text-white/85 hover:bg-white/15 transition-colors"
          >
            <ArrowLeft size={14} /> Exit
          </Link>
        </div>
      </header>

      {/* LIVE ANNOUNCEMENT BANNER */}
      {recentCall && (
        <Motion.div
          key={recentCall.at}
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-[#F36621] via-[#E85B18] to-[#F36621] px-6 py-3 flex items-center justify-center gap-3 text-white shadow-lg"
        >
          <Sparkles size={18} className="shrink-0" />
          <p className="font-display text-sm sm:text-base font-extrabold tracking-wide">
            NOW CALLING TOKEN #{recentCall.ticketNumber} — PLEASE PROCEED TO{" "}
            {recentCall.departmentName.toUpperCase()}
          </p>
        </Motion.div>
      )}

      {/* MAIN COUNTER GRID */}
      <main className="flex-1 p-5 sm:p-8 max-w-[1600px] w-full mx-auto space-y-6">
        {/* SUMMARY STRIP */}
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white/6 border border-white/10 px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-white/60 font-semibold">
                Active Offices
              </p>
              <p className="font-display text-3xl font-extrabold mt-1 tabular-nums">
                {summary.activeDepartments}
              </p>
            </div>
            <Radio size={24} className="text-emerald-400" />
          </div>
          <div className="rounded-2xl bg-[#F36621]/18 border border-[#F36621]/40 px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#FF9E6B] font-semibold">
                Now Serving
              </p>
              <p className="font-display text-3xl font-extrabold mt-1 tabular-nums text-white">
                {summary.totalServing}
              </p>
            </div>
            <Sparkles size={24} className="text-[#F36621]" />
          </div>
          <div className="rounded-2xl bg-white/6 border border-white/10 px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-white/60 font-semibold">
                Students Waiting
              </p>
              <p className="font-display text-3xl font-extrabold mt-1 tabular-nums">
                {summary.totalWaiting}
              </p>
            </div>
            <Users size={24} className="text-sky-400" />
          </div>
        </div>

        {/* DEPARTMENT COUNTERS */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-56 rounded-3xl bg-white/5 border border-white/10 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {counters.map((counter) => (
              <Motion.section
                key={counter.departmentId}
                layout
                className="rounded-3xl bg-[#022A42]/90 border border-white/12 p-6 flex flex-col justify-between shadow-[0_12px_34px_rgba(0,0,0,0.28)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 pb-4 border-b border-white/10">
                    <div>
                      <h2 className="font-display text-lg font-extrabold text-white leading-tight">
                        {counter.departmentName}
                      </h2>
                      <p className="text-xs text-white/60 mt-1 flex items-center gap-1.5">
                        <Clock size={12} /> Est. ~{counter.avgServiceTime} min / student
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                        !counter.isOpen
                          ? "bg-red-500/20 text-red-300 border-red-400/30"
                          : counter.isPaused
                            ? "bg-amber-500/20 text-amber-300 border-amber-400/30"
                            : "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                      }`}
                    >
                      {!counter.isOpen ? "Closed" : counter.isPaused ? "Paused" : "Open"}
                    </span>
                  </div>

                  {/* NOW SERVING HERO */}
                  <div className="py-5 text-center">
                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/55">
                      Now Serving
                    </p>
                    {counter.serving.length > 0 ? (
                      <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
                        {counter.serving.map((t) => (
                          <span
                            key={t.ticketNumber}
                            className="font-mono text-4xl sm:text-5xl font-extrabold px-5 py-2 rounded-2xl bg-[#F36621] text-white shadow-[0_8px_24px_rgba(243,102,33,0.42)] tabular-nums"
                          >
                            #{t.ticketNumber}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 font-display text-3xl font-bold text-white/25 tracking-wider">
                        READY
                      </p>
                    )}
                  </div>

                  {/* NEXT UP & WAITING */}
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white/6 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-white/60 font-semibold shrink-0">Next:</span>
                      {counter.nextUp.length > 0 ? (
                        <div className="flex items-center gap-1.5 overflow-hidden">
                          {counter.nextUp.map((num) => (
                            <span
                              key={num}
                              className="font-mono font-bold px-2 py-0.5 rounded-md bg-white/10 text-white"
                            >
                              #{num}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-white/45">No queue</span>
                      )}
                    </div>
                    <span className="font-semibold text-sky-300 shrink-0">
                      {counter.waitingCount} waiting
                    </span>
                  </div>
                </div>

                {/* LIVE SERVICE AVAILABILITY PILLS */}
                {counter.services.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-white/10 flex flex-wrap gap-1.5">
                    {counter.services.slice(0, 4).map((svc) => (
                      <span
                        key={svc.name}
                        className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-white/6 border border-white/10 text-white/85"
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            STATUS_DOT[svc.status] || STATUS_DOT["not-updated"]
                          }`}
                        />
                        {svc.name}
                      </span>
                    ))}
                  </div>
                )}
              </Motion.section>
            ))}
          </div>
        )}
      </main>

      {/* BOTTOM TICKER FOOTER */}
      <footer className="bg-[#022337] border-t border-white/10 px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-white/70">
        <span>
          Join any queue digitally from your phone at{" "}
          <strong className="text-white">kietsmartqueue.netlify.app</strong> · Discover. Prepare.
          Access. Track.
        </span>
        <span className="text-white/50">
          Auto-synced live via Socket.IO · Privacy-safe display (token numbers only)
        </span>
      </footer>
    </div>
  );
}
