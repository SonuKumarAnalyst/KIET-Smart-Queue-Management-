import { useEffect } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { X, AlertTriangle } from "lucide-react";
import { modalBackdrop, modalPanel } from "../../lib/motion";
import Button from "./Button";

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  maxWidth = "max-w-lg",
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-[#02324D]/55 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={title ? "cf-modal-title" : undefined}
        >
          <Motion.div
            variants={modalPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${maxWidth} cf-glass-strong overflow-hidden`}
          >
            {(title || onClose) && (
              <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--border-color)]">
                <div>
                  {title && (
                    <h3
                      id="cf-modal-title"
                      className="text-lg font-bold text-[var(--text-primary)]"
                    >
                      {title}
                    </h3>
                  )}
                  {description && (
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {description}
                    </p>
                  )}
                </div>
                {onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            )}
            <div className="p-6">{children}</div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = "Confirm action",
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-md">
      <div className="flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] flex items-center justify-center shrink-0">
          <AlertTriangle size={20} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-bold text-[var(--text-primary)]">{title}</h3>
          {description && (
            <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              {description}
            </p>
          )}
        </div>
      </div>
      <div className="mt-6 flex items-center justify-end gap-3">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={onConfirm} loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
