import { useEffect, useState, useCallback, useRef } from "react";
import { socket } from "../../services/socket";

const AUTO_DISMISS_MS = 9000;

/**
 * Connects KIET FlowBot to real-time Socket.IO events so the robot reacts
 * alive to queue calls, request replies, transfers, and availability shifts.
 */
export function useFlowBotReactions({ enabled = true, onNavigate }) {
  const [reaction, setReaction] = useState(null);
  const timerRef = useRef(null);

  const dismissReaction = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setReaction(null);
  }, []);

  const triggerReaction = useCallback((payload) => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
    }
    setReaction({
      id: Date.now(),
      ...payload,
    });
    timerRef.current = window.setTimeout(() => {
      setReaction(null);
      timerRef.current = null;
    }, AUTO_DISMISS_MS);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    const handleTicketCalled = (data) => {
      const tokenNo = data?.ticketNumber ? `#${data.ticketNumber}` : "your token";
      triggerReaction({
        mood: "happy",
        title: "Your Turn Is Now!",
        text: `Token ${tokenNo} is being called at the counter. Please head over now!`,
        actionLabel: "View Queue Pass",
        action: () => onNavigate?.("/student", "dashboard"),
      });
    };

    const handleEmergencyTurn = () => {
      triggerReaction({
        mood: "happy",
        title: "Priority Turn Ready",
        text: "Your emergency priority token is now being served immediately.",
        actionLabel: "Open Queue Pass",
        action: () => onNavigate?.("/student", "dashboard"),
      });
    };

    const handleEmergencyApproved = () => {
      triggerReaction({
        mood: "happy",
        title: "Priority Request Approved",
        text: "Department staff approved your emergency priority request!",
        actionLabel: "Check Status",
        action: () => onNavigate?.("/student", "dashboard"),
      });
    };

    const handleRequestUpdated = (data) => {
      const refId = data?.referenceId ? ` (${data.referenceId})` : "";
      triggerReaction({
        mood: "greeting",
        title: `Request Updated${refId}`,
        text: data?.status
          ? `Your service request status changed to "${data.status}".`
          : "Department staff posted a new response on your service request.",
        actionLabel: "Jump to Reply",
        action: () => onNavigate?.("/student", "helpdesk"),
      });
    };

    const handleRequestTransferred = (data) => {
      const dept = data?.toDepartmentName || "the appropriate department";
      triggerReaction({
        mood: "greeting",
        title: "Request Reassigned",
        text: `Your request was seamlessly transferred to ${dept} with full history preserved.`,
        actionLabel: "Track Request",
        action: () => onNavigate?.("/student", "helpdesk"),
      });
    };

    const handleAvailabilityChanged = (data) => {
      const svcName = data?.serviceName || "A campus service";
      const status = data?.availabilityStatus || data?.status;
      if (status === "temporarily-unavailable" || status === "closed") {
        triggerReaction({
          mood: "empathetic",
          title: "Live Availability Alert",
          text: `${svcName} is currently marked ${status.replace("-", " ")}. You can check alternatives in Campus Services.`,
          actionLabel: "View Services",
          action: () => onNavigate?.("/student", "services"),
        });
      }
    };

    socket.on("ticket_called", handleTicketCalled);
    socket.on("emergency_your_turn", handleEmergencyTurn);
    socket.on("emergency_approved", handleEmergencyApproved);
    socket.on("support_request_updated", handleRequestUpdated);
    socket.on("support_request_transferred", handleRequestTransferred);
    socket.on("service_availability_updated", handleAvailabilityChanged);

    return () => {
      socket.off("ticket_called", handleTicketCalled);
      socket.off("emergency_your_turn", handleEmergencyTurn);
      socket.off("emergency_approved", handleEmergencyApproved);
      socket.off("support_request_updated", handleRequestUpdated);
      socket.off("support_request_transferred", handleRequestTransferred);
      socket.off("service_availability_updated", handleAvailabilityChanged);
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, [enabled, triggerReaction, onNavigate]);

  return { reaction, dismissReaction };
}
