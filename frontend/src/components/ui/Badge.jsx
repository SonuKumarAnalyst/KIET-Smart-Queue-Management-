const TONES = {
  success:
    "bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]",
  warning:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)]",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]",
  info:
    "bg-[var(--status-info-bg)] text-[var(--status-info)] border-[var(--status-info-border)]",
  orange:
    "bg-[var(--kiet-orange-soft)] text-[#F36621] border-[var(--kiet-orange-border)]",
  navy:
    "bg-[#02324D]/10 text-[#02324D] dark:bg-sky-400/15 dark:text-sky-300 border-[#02324D]/20 dark:border-sky-400/25",
  neutral:
    "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)]",
};

export default function Badge({
  children,
  tone = "neutral",
  dot = false,
  pulse = false,
  className = "",
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
        TONES[tone] || TONES.neutral
      } ${className}`}
    >
      {dot && (
        <span
          className={`w-1.5 h-1.5 rounded-full bg-current ${pulse ? "animate-pulse" : ""}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
