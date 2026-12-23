import { motion as Motion } from "framer-motion";
import { EASE_STANDARD } from "../../lib/motion";

export default function ProgressIndicator({
  value = 0,
  label,
  showPercent = false,
  tone = "orange",
  className = "",
}) {
  const pct = Math.min(100, Math.max(0, Math.round(value)));
  const fillClass =
    tone === "navy"
      ? "bg-[#02324D] dark:bg-sky-400"
      : tone === "success"
      ? "bg-emerald-500"
      : "bg-gradient-to-r from-[#F36621] to-[#FF8A4C]";

  return (
    <div className={`space-y-1.5 ${className}`}>
      {(label || showPercent) && (
        <div className="flex items-center justify-between text-xs">
          {label && (
            <span className="font-medium text-[var(--text-secondary)]">{label}</span>
          )}
          {showPercent && (
            <span className="font-bold tabular-nums text-[var(--text-primary)]">
              {pct}%
            </span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Progress"}
        className="h-2 w-full rounded-full bg-[var(--bg-secondary)] overflow-hidden"
      >
        <Motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.45, ease: EASE_STANDARD }}
          className={`h-full rounded-full ${fillClass}`}
        />
      </div>
    </div>
  );
}
