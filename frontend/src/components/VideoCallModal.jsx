import { useEffect, useState } from "react";
import { PhoneOff, Video, X } from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { socket } from "../services/socket";
import { acceptVideoCall, rejectVideoCall, endVideoCall } from "../services/calls";
import { modalBackdrop, modalPanel } from "../lib/motion";
import { Button } from "./ui";
import toast from "react-hot-toast";

export default function VideoCallModal() {
  const [incoming, setIncoming] = useState(null);
  const [activeCall, setActiveCall] = useState(null);

  useEffect(() => {
    const onIncomingCall = (call) => {
      setIncoming(call);
      setActiveCall(null);
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    };
    const onCallAccepted = (call) => {
      setIncoming(null);
      setActiveCall(call);
    };
    const onCallRejected = () => {
      setIncoming(null);
      setActiveCall(null);
      toast.error("The student declined the video call.");
    };
    const onCallEnded = () => {
      setIncoming(null);
      setActiveCall(null);
      toast.success("Video call ended.");
    };
    const onOpenCall = (event) => {
      setIncoming(null);
      setActiveCall(event.detail);
    };

    socket.on("incoming_call", onIncomingCall);
    socket.on("call_accepted", onCallAccepted);
    socket.on("call_rejected", onCallRejected);
    socket.on("call_ended", onCallEnded);
    window.addEventListener("open-video-call", onOpenCall);

    return () => {
      socket.off("incoming_call", onIncomingCall);
      socket.off("call_accepted", onCallAccepted);
      socket.off("call_rejected", onCallRejected);
      socket.off("call_ended", onCallEnded);
      window.removeEventListener("open-video-call", onOpenCall);
    };
  }, []);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== "Escape" || !incoming) return;
      rejectVideoCall(incoming.callId).finally(() => setIncoming(null));
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [incoming]);

  const handleAccept = async () => {
    try {
      const call = await acceptVideoCall(incoming.callId);
      setIncoming(null);
      setActiveCall(call);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not join the call.");
    }
  };

  const handleReject = async () => {
    try {
      await rejectVideoCall(incoming.callId);
    } catch {
      // Remove locally even if request fails
    } finally {
      setIncoming(null);
    }
  };

  const handleEnd = async () => {
    if (!activeCall?.callId) return;
    try {
      await endVideoCall(activeCall.callId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Could not end the call.");
    } finally {
      setActiveCall(null);
    }
  };

  return (
    <AnimatePresence>
      {incoming && (
        <Motion.div
          key="incoming-call"
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          className="fixed inset-0 z-[300] flex items-center justify-center bg-[#02324D]/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="incoming-call-title"
        >
          <Motion.div
            variants={modalPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            className="w-full max-w-sm rounded-2xl border border-[var(--border-color)] bg-[var(--surface-card)] p-6 text-center shadow-[var(--shadow-lg)]"
          >
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F36621]/12 text-[#F36621]">
              <Video size={26} />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#F36621]">
              Incoming CampusFlow Call
            </p>
            <h2
              id="incoming-call-title"
              className="mt-2 text-xl font-bold text-[var(--text-primary)]"
            >
              {incoming.staffName}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Ticket #{incoming.ticketNumber}
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <Button variant="dangerOutline" onClick={handleReject}>
                <X size={16} /> Decline
              </Button>
              <Button variant="primary" onClick={handleAccept}>
                <Video size={16} /> Join Call
              </Button>
            </div>
          </Motion.div>
        </Motion.div>
      )}

      {!incoming && activeCall && (
        <div
          key="active-call"
          className="fixed inset-0 z-[300] flex flex-col bg-[#02324D]"
        >
          <iframe
            title="KIET CampusFlow Secure Video Call"
            src={`https://${activeCall.domain || "meet.jit.si"}/${encodeURIComponent(
              activeCall.roomName
            )}?config.prejoinPageEnabled=true&config.disableDeepLinking=true`}
            allow="camera; microphone; fullscreen; display-capture"
            className="h-full w-full border-0"
          />
          <button
            type="button"
            onClick={handleEnd}
            className="fixed bottom-5 left-1/2 z-[301] flex -translate-x-1/2 items-center gap-2 rounded-full bg-red-600 hover:bg-red-700 px-6 py-3 text-sm font-semibold text-white shadow-2xl transition-colors cursor-pointer"
            aria-label="End video call"
          >
            <PhoneOff size={18} /> End Call
          </button>
        </div>
      )}
    </AnimatePresence>
  );
}
