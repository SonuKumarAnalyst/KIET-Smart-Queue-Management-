export default function GlassCard({
  children,
  variant = "default",
  interactive = false,
  className = "",
  ...props
}) {
  const variantClass =
    variant === "strong"
      ? "cf-glass-strong"
      : variant === "navy"
      ? "cf-glass-navy text-white"
      : "cf-glass";

  return (
    <div
      className={`${variantClass} ${
        interactive
          ? "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lg)]"
          : ""
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
