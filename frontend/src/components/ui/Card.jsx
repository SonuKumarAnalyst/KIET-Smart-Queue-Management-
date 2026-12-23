import { motion as Motion } from "framer-motion";
import { staggerItem } from "../../lib/motion";
import AnimatedCounter from "./AnimatedCounter";

export function Card({ children, className = "", interactive = false, ...props }) {
  return (
    <div
      className={`cf-card ${interactive ? "cf-card-interactive" : ""} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description, action, className = "" }) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-6 py-4 border-b border-[var(--border-color)] ${className}`}
    >
      <div>
        <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
        {description && (
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  subtext,
  hint,
  icon: Icon,
  tone = "navy",
  className = "",
}) {
  const iconStyles = {
    navy: "bg-[#02324D]/10 text-[#02324D] dark:bg-sky-400/15 dark:text-sky-300",
    orange: "bg-[#F36621]/12 text-[#F36621]",
    success: "bg-[var(--status-success-bg)] text-[var(--status-success)]",
    warning: "bg-[var(--status-warning-bg)] text-[var(--status-warning)]",
    danger: "bg-[var(--status-danger-bg)] text-[var(--status-danger)]",
    info: "bg-[var(--status-info-bg)] text-[var(--status-info)]",
  };

  const subtitle = subtext || hint;

  return (
    <Motion.div
      variants={staggerItem}
      className={`cf-card cf-card-interactive p-5 relative overflow-hidden ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            {label}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold text-[var(--text-primary)] font-display tabular-nums">
            <AnimatedCounter value={value} />
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-[var(--text-secondary)] truncate" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              iconStyles[tone] || iconStyles.navy
            }`}
          >
            <Icon size={20} aria-hidden="true" />
          </div>
        )}
      </div>
    </Motion.div>
  );
}
