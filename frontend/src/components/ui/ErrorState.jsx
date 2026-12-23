import { AlertTriangle, RefreshCcw } from "lucide-react";
import Button from "./Button";

export default function ErrorState({
  title = "Something went wrong",
  description = "We couldn't load this section right now. Please try again.",
  onRetry,
  retryLabel = "Try again",
  className = "",
}) {
  return (
    <div
      role="alert"
      className={`rounded-2xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-6 text-center flex flex-col items-center justify-center ${className}`}
    >
      <div className="w-11 h-11 rounded-xl bg-[var(--status-danger)]/15 text-[var(--status-danger)] flex items-center justify-center mb-3">
        <AlertTriangle size={20} aria-hidden="true" />
      </div>
      <h3 className="text-sm font-bold text-[var(--text-primary)]">{title}</h3>
      <p className="mt-1 text-xs text-[var(--text-secondary)] max-w-md">{description}</p>
      {onRetry && (
        <div className="mt-4">
          <Button size="sm" variant="secondary" onClick={onRetry}>
            <RefreshCcw size={14} /> {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
