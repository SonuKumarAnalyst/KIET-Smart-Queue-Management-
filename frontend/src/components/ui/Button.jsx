import { forwardRef } from "react";
import { Loader2 } from "lucide-react";

const VARIANTS = {
  primary:
    "bg-[#F36621] text-white hover:bg-[#DC5414] border-transparent shadow-xs hover:shadow-md",
  navy:
    "bg-[#02324D] text-white hover:bg-[#0A4668] border-transparent shadow-xs",
  secondary:
    "bg-[var(--surface-card)] text-[var(--text-primary)] border-[var(--border-color)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]",
  ghost:
    "bg-transparent text-[var(--text-secondary)] border-transparent hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]",
  danger:
    "bg-[var(--status-danger)] text-white hover:opacity-90 border-transparent shadow-xs",
  dangerOutline:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)] hover:opacity-90",
};

const SIZES = {
  sm: "h-9 px-3.5 text-xs rounded-lg gap-1.5",
  md: "h-10 px-4 text-sm rounded-[10px] gap-2",
  lg: "h-12 px-6 text-sm rounded-xl gap-2",
};

const Button = forwardRef(function Button(
  {
    children,
    variant = "primary",
    size = "md",
    loading = false,
    disabled = false,
    className = "",
    type = "button",
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-semibold border transition-all duration-150 active:scale-[0.985] disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
