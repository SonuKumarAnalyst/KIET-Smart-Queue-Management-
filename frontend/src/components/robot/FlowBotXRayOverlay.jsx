import { useEffect, useState, useCallback } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { ScanSearch, X, Database, Sparkles, MessageSquare } from "lucide-react";
import FlowBotAvatar from "./FlowBotAvatar";
import { explainInspectedElement } from "../../lib/flowbotIntents";
import { EASE_STANDARD } from "../../lib/motion";

/**
 * KIET FlowBot — "Click Anything to Explain" X-Ray Inspector Mode
 * Hover any section/card/button to highlight it; click to get an instant FlowBot breakdown.
 */
export default function FlowBotXRayOverlay({
  active,
  onClose,
  onAskFlowBot,
}) {
  const [hoverRect, setHoverRect] = useState(null);
  const [selectedInfo, setSelectedInfo] = useState(null);

  const handleClose = useCallback(() => {
    setHoverRect(null);
    setSelectedInfo(null);
    onClose?.();
  }, [onClose]);

  useEffect(() => {
    if (!active) return undefined;

    const isOverlayNode = (target) =>
      target?.closest?.('[data-flowbot-xray="true"]');

    const handleMouseMove = (e) => {
      if (isOverlayNode(e.target)) {
        setHoverRect(null);
        return;
      }
      const target =
        e.target?.closest?.("[data-tour], section, article, table, button, a, form") ||
        e.target;
      if (!target || typeof target.getBoundingClientRect !== "function") return;
      const r = target.getBoundingClientRect();
      if (r.width < 16 || r.height < 16) return;
      setHoverRect({
        top: r.top,
        left: r.left,
        width: r.width,
        height: r.height,
      });
    };

    const handleClick = (e) => {
      if (isOverlayNode(e.target)) return;
      e.preventDefault();
      e.stopPropagation();

      const info = explainInspectedElement(e.target);
      const r = e.target?.getBoundingClientRect?.();
      setSelectedInfo({
        ...info,
        rect: r
          ? { top: r.top, left: r.left, width: r.width, height: r.height }
          : null,
      });
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") handleClose();
    };

    document.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("click", handleClick, true);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("click", handleClick, true);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [active, handleClose]);

  if (!active) return null;

  return (
    <>
      {/* TOP SCANNER STATUS BAR */}
      <div
        data-flowbot-xray="true"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[130] flex items-center gap-3 px-4 py-2 rounded-full bg-[#02324D] text-white border border-[#F36621]/50 shadow-[0_12px_32px_rgba(2,50,77,0.45)]"
        role="status"
      >
        <ScanSearch size={16} className="text-[#F36621] animate-pulse shrink-0" />
        <span className="text-xs font-semibold whitespace-nowrap">
          FlowBot X-Ray Mode · Click any widget to explain
        </span>
        <button
          type="button"
          onClick={handleClose}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/12 hover:bg-white/20 text-[11px] font-bold transition-colors cursor-pointer"
        >
          <X size={12} /> Exit (Esc)
        </button>
      </div>

      {/* HOVER HIGHLIGHT BOX */}
      {hoverRect && (
        <div
          aria-hidden="true"
          className="fixed z-[122] pointer-events-none rounded-xl border-2 border-[#F36621] bg-[#F36621]/10 transition-all duration-75"
          style={{
            top: Math.max(4, hoverRect.top - 4),
            left: Math.max(4, hoverRect.left - 4),
            width: hoverRect.width + 8,
            height: hoverRect.height + 8,
          }}
        />
      )}

      {/* EXPLANATION CARD */}
      <AnimatePresence>
        {selectedInfo && (
          <Motion.div
            data-flowbot-xray="true"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE_STANDARD }}
            className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[130] w-[calc(100vw-2rem)] max-w-md cf-glass-strong rounded-2xl p-4 sm:p-5 border border-[#F36621]/40 shadow-[0_20px_54px_rgba(2,50,77,0.4)]"
            role="dialog"
            aria-label={`FlowBot explanation: ${selectedInfo.title}`}
          >
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-[#02324D] flex items-center justify-center shrink-0">
                <FlowBotAvatar mood="happy" size="sm" trackCursor={true} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-[var(--text-primary)] leading-snug">
                    {selectedInfo.title}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSelectedInfo(null)}
                    aria-label="Close explanation"
                    className="p-1 rounded-lg text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] cursor-pointer"
                  >
                    <X size={14} />
                  </button>
                </div>

                <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {selectedInfo.what}
                </p>

                <div className="mt-2.5 flex items-start gap-1.5 rounded-xl bg-[var(--bg-secondary)] px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                  <Database
                    size={13}
                    className="text-[#02324D] dark:text-[#F36621] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="text-[var(--text-primary)]">Live Data:</strong>{" "}
                    {selectedInfo.data}
                  </span>
                </div>

                <div className="mt-2 flex items-start gap-1.5 text-[11px] text-[var(--text-secondary)]">
                  <Sparkles
                    size={13}
                    className="text-[#F36621] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{selectedInfo.action}</span>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const topic = selectedInfo.title;
                      handleClose();
                      onAskFlowBot?.(`Tell me more about ${topic}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#02324D] text-white hover:bg-[#0A4668] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <MessageSquare size={12} /> Ask FlowBot More
                  </button>
                </div>
              </div>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
