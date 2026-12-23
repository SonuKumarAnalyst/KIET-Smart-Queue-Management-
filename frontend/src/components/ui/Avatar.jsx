const SIZES = {
  sm: "w-7 h-7 text-[11px] rounded-lg",
  md: "w-9 h-9 text-xs rounded-xl",
  lg: "w-11 h-11 text-sm rounded-xl",
};

export default function Avatar({
  name = "User",
  size = "md",
  tone = "orange",
  className = "",
}) {
  const initial = String(name || "U").trim().charAt(0).toUpperCase() || "U";
  const bg =
    tone === "navy"
      ? "bg-[#02324D] text-white"
      : "bg-gradient-to-br from-[#F36621] to-[#DC5414] text-white";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center font-display font-bold shrink-0 shadow-xs ${
        SIZES[size] || SIZES.md
      } ${bg} ${className}`}
    >
      {initial}
    </span>
  );
}
