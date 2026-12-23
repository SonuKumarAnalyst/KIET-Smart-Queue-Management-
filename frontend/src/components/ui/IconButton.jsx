export default function IconButton({
  icon: Icon,
  label,
  variant = "surface",
  size = "md",
  className = "",
  ...props
}) {
  const variants = {
    surface:
      "border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] hover:border-[var(--border-strong)]",
    ghost:
      "border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]",
    sidebar:
      "border-white/15 bg-white/10 text-white hover:bg-white/16",
  };

  const sizes = {
    sm: "w-8 h-8 rounded-lg",
    md: "w-9 h-9 rounded-xl",
    lg: "w-10 h-10 rounded-xl",
  };

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center border transition-all duration-150 active:scale-95 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        variants[variant] || variants.surface
      } ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {Icon && <Icon size={size === "sm" ? 15 : 17} aria-hidden="true" />}
    </button>
  );
}
