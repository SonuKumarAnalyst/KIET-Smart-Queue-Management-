import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCircle2, Clock, Ticket as TicketIcon } from "lucide-react";
import api from "../../services/api";
import { socket } from "../../services/socket";
import { Button, Badge, Modal, PageLoader } from "../../components/ui";

export default function GuestTicket() {
  const navigate = useNavigate();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [servingTickets, setServingTickets] = useState([]);
  const [message, setMessage] = useState("");

  const [ticketCompleted, setTicketCompleted] = useState(false);
  const [showCompletedPopup, setShowCompletedPopup] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);

  const joinedRef = useRef(false);

  useEffect(() => {
    const restoreTicket = async () => {
      const guestToken = localStorage.getItem("guestToken");

      if (!guestToken) {
        navigate("/guest/join");
        return;
      }

      try {
        const res = await api.get("/guest/restore", {
          headers: { "x-guest-token": guestToken },
          withCredentials: true,
        });

        setTicket(res.data);

        if (res.data.departmentId) {
          const servingRes = await api.get(
            `/queue/current-serving/${res.data.departmentId}`
          );
          setServingTickets(servingRes.data.servingTickets || []);
        }
      } catch {
        localStorage.removeItem("guestToken");
        navigate("/guest/join");
      } finally {
        setLoading(false);
      }
    };

    restoreTicket();
  }, [navigate]);

  useEffect(() => {
    if (!ticket?.departmentId) return;

    if (!joinedRef.current) {
      socket.emit("join_department", ticket.departmentId);
      socket.emit("join_ticket", ticket.ticketId || ticket._id);
      joinedRef.current = true;
    }

    const refreshTicket = async () => {
      const guestToken = localStorage.getItem("guestToken");
      if (!guestToken) return;
      try {
        const res = await api.get("/guest/restore", {
          headers: { "x-guest-token": guestToken },
          withCredentials: true,
        });
        setTicket(res.data);
      } catch (err) {
        console.error("Refresh ticket failed:", err);
      }
    };

    const onTicketTransferred = (data) => {
      setTicket((prev) => ({
        ...prev,
        departmentId: data.departmentId,
        department: data.toDepartmentName,
      }));
      joinedRef.current = false;
      socket.emit("join_department", data.departmentId);
      refreshTicket();
      setMessage(`Ticket transferred to ${data.toDepartmentName}`);
    };

    const onTicketCalled = (data) => {
      setServingTickets((prev) => {
        const other = prev.filter(
          (t) => t.servedBy !== data.servedBy && t.ticketNumber !== "EMERGENCY"
        );
        return [...other, { ticketNumber: data.ticketNumber, servedBy: data.servedBy }];
      });
      if (data.ticketNumber === ticket.ticketNumber) {
        setIsMyTurn(true);
      }
      refreshTicket();
    };

    const onTicketCompleted = (data) => {
      setServingTickets((prev) =>
        prev.filter((t) => t.ticketNumber !== data.ticketNumber)
      );
      if (data.ticketNumber === ticket.ticketNumber) {
        setIsMyTurn(false);
        setTicketCompleted(true);
        setShowCompletedPopup(true);
      }
      refreshTicket();
    };

    const onEmergencyStarted = (data) => {
      setServingTickets([{ ticketNumber: "EMERGENCY", note: data.note }]);
      setMessage(data.note || "Emergency priority service in progress. Please wait.");
    };

    const onEmergencyEnded = () => {
      setServingTickets([]);
      setMessage("Emergency resolved. Queue resumed.");
      refreshTicket();
    };

    const onEmergencyYourTurn = () => {
      setIsMyTurn(true);
      setServingTickets([{ ticketNumber: "EMERGENCY" }]);
    };

    const onEmergencyServed = () => {
      setIsMyTurn(false);
      setTicketCompleted(true);
      setShowCompletedPopup(true);
    };

    socket.on("ticket_called", onTicketCalled);
    socket.on("ticket_completed", onTicketCompleted);
    socket.on("emergency_started", onEmergencyStarted);
    socket.on("emergency_ended", onEmergencyEnded);
    socket.on("emergency_your_turn", onEmergencyYourTurn);
    socket.on("emergency_served", onEmergencyServed);
    socket.on("ticket_transferred", onTicketTransferred);

    return () => {
      socket.off("ticket_called", onTicketCalled);
      socket.off("ticket_completed", onTicketCompleted);
      socket.off("emergency_started", onEmergencyStarted);
      socket.off("emergency_ended", onEmergencyEnded);
      socket.off("emergency_your_turn", onEmergencyYourTurn);
      socket.off("emergency_served", onEmergencyServed);
      socket.off("ticket_transferred", onTicketTransferred);
    };
  }, [ticket]);

  useEffect(() => {
    if (isMyTurn && alertsEnabled && navigator.vibrate) {
      navigator.vibrate([400, 200, 400, 200, 400]);
    }
  }, [isMyTurn, alertsEnabled]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);

  const enableAlerts = () => {
    if (navigator.vibrate) navigator.vibrate(50);
    setAlertsEnabled(true);
  };

  const handleCancel = async () => {
    const guestToken = localStorage.getItem("guestToken");
    if (!guestToken) return;

    try {
      await api.post(
        "/guest/cancel",
        {},
        {
          headers: { "x-guest-token": guestToken },
          withCredentials: true,
        }
      );

      localStorage.removeItem("guestToken");
      socket.disconnect();
      navigate("/guest/join");
    } catch {
      setMessage("Failed to cancel ticket. Please try again.");
    }
  };

  const estimatedTime =
    ticket?.position && ticket.position > 0 ? ticket.position * 5 : null;

  if (loading) return <PageLoader label="Loading your guest ticket…" />;

  if (!ticket) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4">
        <div className="cf-card p-8 text-center max-w-sm w-full">
          <p className="text-sm text-[var(--text-secondary)]">No active ticket found.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--bg-primary)] px-4 py-10 flex items-center justify-center">
      <div className="w-full max-w-md space-y-5">
        {/* BRAND BAR */}
        <div className="flex items-center justify-between">
          <div className="bg-white rounded-xl px-2.5 py-1.5 border border-[var(--border-color)]">
            <img
              src="/assets/kiet-university-logo.jpg"
              alt="KIET University"
              className="h-7 w-auto object-contain"
            />
          </div>
          <Badge tone="navy" dot pulse>
            Live Guest Ticket
          </Badge>
        </div>

        {/* ALERTS BUTTON */}
        {!alertsEnabled && (
          <Button variant="navy" onClick={enableAlerts} className="w-full">
            <Bell size={16} /> Enable Vibration Turn Alerts
          </Button>
        )}

        {message && (
          <div className="rounded-xl border border-[var(--status-info-border)] bg-[var(--status-info-bg)] px-4 py-3 text-sm font-medium text-[var(--status-info)] text-center">
            {message}
          </div>
        )}

        {/* TICKET HERO */}
        <div className="cf-card overflow-hidden">
          <div className="bg-[#02324D] text-white p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-white/70">
              {ticket.department || "Campus Department"}
            </p>
            <p className="mt-3 font-display text-6xl font-extrabold tracking-tight tabular-nums">
              {ticket.ticketNumber}
            </p>
            <div className="mt-4 flex items-center justify-center gap-3 text-xs text-white/80">
              <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full">
                <TicketIcon size={13} /> Position #{ticket.position ?? "--"}
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white/10 px-3 py-1 rounded-full">
                <Clock size={13} /> ~{estimatedTime ?? "--"} min
              </span>
            </div>

            {isMyTurn && (
              <div className="mt-5 rounded-xl bg-[#F36621] px-4 py-2.5 text-sm font-bold text-white animate-pulse">
                It&apos;s your turn! Please proceed to the counter.
              </div>
            )}
          </div>

          {/* NOW SERVING */}
          <div className="p-6">
            <p className="text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)] text-center mb-4">
              Currently Serving
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {servingTickets.length > 0 ? (
                servingTickets.map((t, idx) => (
                  <div
                    key={idx}
                    className="px-5 py-3 rounded-xl border border-[var(--border-color)] bg-[var(--surface-subtle)] text-center min-w-[110px]"
                  >
                    <p className="font-display text-2xl font-bold text-[#02324D] dark:text-sky-300 tabular-nums">
                      {t.ticketNumber}
                    </p>
                    {t.servedBy && (
                      <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {t.servedBy.fullName || "Counter"}
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-sm text-[var(--text-tertiary)]">
                  Waiting for next counter call
                </p>
              )}
            </div>

            {!ticketCompleted && (
              <div className="mt-6 pt-5 border-t border-[var(--border-color)]">
                <Button
                  variant="dangerOutline"
                  onClick={handleCancel}
                  disabled={isMyTurn}
                  className="w-full"
                >
                  Cancel Ticket
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Modal
        open={showCompletedPopup}
        onClose={() => setShowCompletedPopup(false)}
        maxWidth="max-w-sm"
      >
        <div className="text-center py-2">
          <div className="w-12 h-12 rounded-2xl bg-[var(--status-success-bg)] text-[var(--status-success)] flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={24} />
          </div>
          <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
            Service Completed
          </h3>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Thank you for visiting KIET Deemed to be University.
          </p>
          <Button
            variant="primary"
            className="w-full mt-6"
            onClick={() => {
              localStorage.removeItem("guestToken");
              socket.disconnect();
              navigate("/guest/join");
            }}
          >
            Done
          </Button>
        </div>
      </Modal>
    </main>
  );
}
