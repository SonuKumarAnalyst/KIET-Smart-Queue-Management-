import { useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Volume2,
  VolumeX,
  Sparkles,
  Pause,
  Play,
} from "lucide-react";
import FlowBotAvatar from "./FlowBotAvatar";
import { EASE_STANDARD } from "../../lib/motion";

const PAD = 10;

function computePopoverPosition(rect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cardW = Math.min(350, vw - 24);
  const cardH = 220;

  if (!rect) {
    return {
      left: Math.max(12, Math.round((vw - cardW) / 2)),
      top: Math.max(20, Math.round((vh - cardH) / 2)),
      width: cardW,
    };
  }

  // Prefer placing below target; otherwise above; clamp horizontally
  const spaceBelow = vh - rect.bottom;
  const spaceAbove = rect.top;

  let top;
  if (spaceBelow >= cardH + 24) {
    top = rect.bottom + 18;
  } else if (spaceAbove >= cardH + 24) {
    top = rect.top - cardH - 18;
  } else {
    top = Math.max(16, Math.min(vh - cardH - 16, rect.top + 16));
  }

  const idealLeft = rect.left + rect.width / 2 - cardW / 2;
  const left = Math.max(12, Math.min(vw - cardW - 12, idealLeft));

  return { left: Math.round(left), top: Math.round(top), width: cardW };
}

export default function FlowBotTourOverlay({
  active,
  steps = [],
  tourKey = "public",
  autoPlay = false,
  voiceEnabled = false,
  onToggleVoice,
  onClose,
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [autoPaused, setAutoPaused] = useState(false);

  const currentStep = steps[stepIndex] || null;
  const isAutoRunning = active && autoPlay && !autoPaused;

  const dispatchTabSwitch = useCallback(
    (tab) => {
      if (!tab) return;
      const eventName =
        tourKey === "staff"
          ? "campusflow-staff-navigate"
          : tourKey === "admin"
          ? "campusflow-admin-navigate"
          : "campusflow-navigate";
      window.dispatchEvent(new CustomEvent(eventName, { detail: { tab } }));
    },
    [tourKey]
  );

  const measureTarget = useCallback(() => {
    if (!currentStep?.selector) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(currentStep.selector);
    if (!el) {
      setTargetRect(null);
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
    const updateRect = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setTargetRect({
          top: r.top,
          left: r.left,
          width: r.width,
          height: r.height,
          bottom: r.bottom,
          right: r.right,
        });
      }
    };
    updateRect();
    const t = setTimeout(updateRect, 360);
    return () => clearTimeout(t);
  }, [currentStep]);

  // Switch tab & locate target whenever step changes
  useEffect(() => {
    if (!active || !currentStep) return;
    if (currentStep.tab) {
      dispatchTabSwitch(currentStep.tab);
    }
    const timer = setTimeout(() => {
      measureTarget();
    }, currentStep.tab ? 280 : 60);

    const onResize = () => measureTarget();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize);
    };
  }, [active, currentStep, dispatchTabSwitch, measureTarget]);

  // Escape key closes tour
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
      if (e.key === "ArrowRight") {
        setStepIndex((i) => (i + 1 < steps.length ? i + 1 : i));
      }
      if (e.key === "ArrowLeft") {
        setStepIndex((i) => (i > 0 ? i - 1 : 0));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, steps.length, onClose]);

  // Optional Web Speech narration when voiceEnabled is on
  useEffect(() => {
    if (!active || !currentStep || typeof window === "undefined" || !window.speechSynthesis) {
      return;
    }
    window.speechSynthesis.cancel();
    if (!voiceEnabled) return;
    const utter = new SpeechSynthesisUtterance(
      `${currentStep.title}. ${currentStep.body}`
    );
    utter.rate = 1.04;
    utter.pitch = 1.05;
    window.speechSynthesis.speak(utter);
    return () => window.speechSynthesis.cancel();
  }, [active, currentStep, voiceEnabled]);

  const handleClose = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setStepIndex(0);
    setAutoPaused(false);
    onClose?.();
  }, [onClose]);

  // Presentation Auto-Pilot: automatically advance steps every 5.5s
  useEffect(() => {
    if (!isAutoRunning || !currentStep) return undefined;
    const timer = window.setTimeout(() => {
      if (stepIndex + 1 >= steps.length) {
        handleClose();
      } else {
        setStepIndex((i) => i + 1);
      }
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [isAutoRunning, currentStep, stepIndex, steps.length, handleClose]);

  const handleNext = () => {
    if (stepIndex + 1 >= steps.length) {
      handleClose();
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const handlePrev = () => {
    setStepIndex((i) => Math.max(0, i - 1));
  };

  const pos = computePopoverPosition(targetRect);

  return (
    <AnimatePresence>
      {active && currentStep && (
        <div
          className="fixed inset-0 z-[140] pointer-events-none"
          role="dialog"
          aria-modal="false"
          aria-label="KIET FlowBot Guided Tour"
        >
          {/* Subtle dim backdrop */}
          <Motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-[#012033]/45 backdrop-blur-[1.5px] pointer-events-auto"
          />

          {/* Glowing KIET Orange Spotlight Ring around target element */}
          {targetRect && (
            <Motion.div
              animate={{
                top: Math.max(4, targetRect.top - PAD),
                left: Math.max(4, targetRect.left - PAD),
                width: targetRect.width + PAD * 2,
                height: targetRect.height + PAD * 2,
              }}
              transition={{ duration: 0.35, ease: EASE_STANDARD }}
              className="fixed rounded-2xl border-2 border-[#F36621] shadow-[0_0_0_4px_rgba(243,102,33,0.22),0_0_32px_rgba(243,102,33,0.35)] pointer-events-none z-[141]"
            />
          )}

          {/* Gliding KIET FlowBot + Frosted Glass Speech Card */}
          <Motion.div
            initial={{ opacity: 0, scale: 0.94, top: pos.top, left: pos.left }}
            animate={{ opacity: 1, scale: 1, top: pos.top, left: pos.left }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.38, ease: EASE_STANDARD }}
            style={{ width: pos.width }}
            className="fixed z-[142] pointer-events-auto"
          >
            <div className="cf-glass-strong p-4 sm:p-5 border border-[#F36621]/35 shadow-[var(--shadow-lg)] relative overflow-hidden">
              {autoPlay && (
                <div
                  className="absolute top-0 left-0 right-0 h-1 bg-[var(--border-color)] overflow-hidden"
                  aria-hidden="true"
                >
                  <Motion.div
                    key={`autopilot-${stepIndex}-${autoPaused}`}
                    initial={{ width: "0%" }}
                    animate={{ width: autoPaused ? "0%" : "100%" }}
                    transition={{ duration: autoPaused ? 0 : 5.5, ease: "linear" }}
                    className="h-full bg-[#F36621]"
                  />
                </div>
              )}
              <div className="flex items-start gap-3">
                <div className="shrink-0 -mt-1">
                  <FlowBotAvatar mood={currentStep.mood || "happy"} size="md" trackCursor />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-[#F36621]">
                      <Sparkles size={11} aria-hidden="true" />
                      {autoPlay ? "Auto-Pilot Showcase" : "KIET FlowBot Tour"} · {stepIndex + 1}/{steps.length}
                    </span>
                    <div className="flex items-center gap-1">
                      {autoPlay && (
                        <button
                          type="button"
                          onClick={() => setAutoPaused((p) => !p)}
                          title={autoPaused ? "Resume Auto-Pilot" : "Pause Auto-Pilot"}
                          aria-label={autoPaused ? "Resume Auto-Pilot" : "Pause Auto-Pilot"}
                          className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                        >
                          {autoPaused ? <Play size={14} /> : <Pause size={14} />}
                        </button>
                      )}
                      {typeof window !== "undefined" && "speechSynthesis" in window && (
                        <button
                          type="button"
                          onClick={onToggleVoice}
                          title={voiceEnabled ? "Mute FlowBot voice" : "Enable FlowBot voice"}
                          aria-label={voiceEnabled ? "Mute FlowBot voice" : "Enable FlowBot voice"}
                          className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                        >
                          {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleClose}
                        aria-label="Exit guided tour"
                        className="p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                  <h4 className="mt-1 font-display text-sm font-bold text-[var(--text-primary)]">
                    {currentStep.title}
                  </h4>
                  <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                    {currentStep.body}
                  </p>
                </div>
              </div>

              {/* Footer progress dots & navigation */}
              <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  {steps.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all ${
                        i === stepIndex
                          ? "w-4 bg-[#F36621]"
                          : "w-1.5 bg-[var(--border-strong)]"
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  {stepIndex > 0 && (
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={13} /> Back
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#F36621] text-white hover:bg-[#DC5414] transition-colors cursor-pointer"
                  >
                    {stepIndex + 1 >= steps.length ? "Finish" : "Next"}
                    {stepIndex + 1 < steps.length && <ChevronRight size={13} />}
                  </button>
                </div>
              </div>
            </div>
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
