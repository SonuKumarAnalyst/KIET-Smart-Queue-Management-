import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { readTheme, setTheme } from "../lib/theme";

export default function ThemeToggle({ className = "", variant = "surface" }) {
  const [isDark, setIsDark] = useState(readTheme);

  useEffect(() => {
    const syncTheme = (event) => setIsDark(Boolean(event.detail));
    window.addEventListener("app-theme-change", syncTheme);
    return () => window.removeEventListener("app-theme-change", syncTheme);
  }, []);

  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  const Icon = isDark ? Sun : Moon;

  const styleByVariant =
    variant === "sidebar"
      ? "border-white/15 bg-white/10 text-white hover:bg-white/15"
      : "border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)]";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={`inline-flex items-center justify-center rounded-xl border p-2 transition-colors cursor-pointer ${styleByVariant} ${className}`}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
