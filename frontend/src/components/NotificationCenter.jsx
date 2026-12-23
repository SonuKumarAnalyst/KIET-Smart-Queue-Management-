import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  Bell,
  CheckCheck,
  Trash2,
  Ticket,
  FileText,
  Radio,
  Sparkles,
  ArrowUpRight,
  X,
} from "lucide-react";
import { socket } from "../services/socket";
import { EASE_STANDARD } from "../lib/motion";

const MAX_ITEMS = 25;

/**
 * Feature 6: Unified Notification Bell & Action Center
 * Collects live Socket.IO events for Student, Staff, and Admin workspaces.
 */
export default function NotificationCenter({ role = "student", onSelectTab }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const panelRef = useRef(null);

  const unreadCount = items.filter((i) => !i.read).length;

  useEffect(() => {
    const pushItem = (entry) => {
      setItems((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          read: false,
          timestamp: new Date().toISOString(),
          ...entry,
        },
        ...prev.slice(0, MAX_ITEMS - 1),
      ]);
    };

    const onTicketCalled = (data) =>
      pushItem({
        kind: "queue",
        title: `Token #${data?.ticketNumber || ""} Called`,
        body: "Please proceed to your department counter now.",
        tab: role === "student" ? "dashboard" : "overview",
      });

    const onEmergencyApproved = () =>
      pushItem({
        kind: "queue",
        title: "Emergency Priority Approved",
        body: "Your urgent priority request has been approved by staff.",
        tab: "dashboard",
      });

    const onRequestUpdated = (data) =>
      pushItem({
        kind: "request",
        title: `Request ${data?.referenceId || ""} Updated`,
        body: data?.status
          ? `Status changed to "${data.status}".`
          : "A new staff update or document verification was posted.",
        tab: "helpdesk",
      });

    const onRequestTransferred = (data) =>
      pushItem({
        kind: "request",
        title: `Request Transferred`,
        body: `Reassigned to ${data?.toDepartmentName || "another department"} with history preserved.`,
        tab: "helpdesk",
      });

    const onAvailability = (data) =>
      pushItem({
        kind: "availability",
        title: `${data?.serviceName || "Service"} Availability Changed`,
        body: `Live status is now ${(data?.liveAvailability?.status || "updated").replace(/-/g, " ")}.`,
        tab: "services",
      });

    const onBroadcast = (data) =>
      pushItem({
        kind: "broadcast",
        title: "Department Announcement",
        body: data?.message || "New operational update from your department.",
        tab: role === "student" ? "dashboard" : "overview",
      });

    socket.on("ticket_called", onTicketCalled);
    socket.on("emergency_approved", onEmergencyApproved);
    socket.on("support_request_updated", onRequestUpdated);
    socket.on("support_request_transferred", onRequestTransferred);
    socket.on("service_availability_updated", onAvailability);
    socket.on("broadcast", onBroadcast);

    return () => {
      socket.off("ticket_called", onTicketCalled);
      socket.off("emergency_approved", onEmergencyApproved);
      socket.off("support_request_updated", onRequestUpdated);
      socket.off("support_request_transferred", onRequestTransferred);
      socket.off("service_availability_updated", onAvailability);
      socket.off("broadcast", onBroadcast);
    };
  }, [role]);

  // Close popover on outside click / Escape
  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const markAllRead = () => {
    setItems((prev) => prev.map((i) => ({ ...i, read: true })));
  };

  const handleItemClick = (item) => {
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, read: true } : i))
    );
    if (item.tab && onSelectTab) {
      onSelectTab(item.tab);
    } else if (item.route) {
      navigate(item.route);
    }
    setOpen(false);
  };

  const iconFor = (kind) => {
    if (kind === "queue") return <Ticket size={14} className="text-[#F36621]" />;
    if (kind === "request") return <FileText size={14} className="text-sky-500" />;
    if (kind === "availability") return <Radio size={14} className="text-emerald-500" />;
    return <Sparkles size={14} className="text-amber-500" />;
  };

  return (
    <div ref={panelRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
        title="Live CampusFlow Notifications"
        className="relative p-2 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
      >
        <Bell size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#F36621] text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-[#02324D]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <Motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={{ duration: 0.18, ease: EASE_STANDARD }}
            className="fixed md:absolute left-4 right-4 md:left-0 md:right-auto top-16 md:top-11 z-[110] md:w-[330px] cf-glass-strong rounded-2xl border border-[var(--border-color)] shadow-[var(--shadow-lg)] overflow-hidden"
            role="dialog"
            aria-label="Live Notifications"
          >
            <div className="px-4 py-3 bg-[#02324D] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell size={14} className="text-[#F36621]" />
                <span className="font-display text-xs font-bold">
                  Live Activity Center
                </span>
                {unreadCount > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#F36621]">
                    {unreadCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllRead}
                    title="Mark all read"
                    className="p-1 rounded-md text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <CheckCheck size={14} />
                  </button>
                )}
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setItems([])}
                    title="Clear notifications"
                    className="p-1 rounded-md text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="p-1 rounded-md text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border-color)] bg-[var(--surface-card)]">
              {items.length === 0 ? (
                <div className="p-6 text-center space-y-1.5">
                  <Bell size={22} className="mx-auto text-[var(--text-tertiary)]" />
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    You&apos;re all caught up
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Real-time queue calls, staff updates, and availability alerts will appear here live.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-2.5 hover:bg-[var(--surface-hover)] transition-colors cursor-pointer ${
                      item.read ? "opacity-75" : "bg-[var(--kiet-orange-soft)]/35"
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">{iconFor(item.kind)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {item.title}
                        </p>
                        {!item.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F36621] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 leading-snug">
                        {item.body}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-tertiary)]">
                        <span>
                          {new Date(item.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-[#F36621] font-semibold">
                          Open <ArrowUpRight size={10} />
                        </span>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
