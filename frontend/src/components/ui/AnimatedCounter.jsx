import { useEffect, useState } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

/**
 * Smoothly animates numeric values (e.g., KPI counts) while respecting prefers-reduced-motion.
 * Passes non-numeric strings (e.g., "Unavailable") straight through safely.
 */
export default function AnimatedCounter({ value, duration = 450, className = "" }) {
  const isNumeric = typeof value === "number" && Number.isFinite(value);
  const reduced = prefersReducedMotion();
  const [display, setDisplay] = useState(isNumeric ? value : 0);

  useEffect(() => {
    if (!isNumeric || reduced) return;

    let rafId = 0;
    const startVal = 0;
    const startTime = performance.now();
    const isInt = Number.isInteger(value);

    const step = (now) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + (value - startVal) * eased;
      setDisplay(isInt ? Math.round(next) : Math.round(next * 10) / 10);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, isNumeric, reduced, duration]);

  if (!isNumeric) {
    return <span className={className}>{value}</span>;
  }

  const shown = reduced ? value : display;
  return <span className={`tabular-nums ${className}`}>{shown.toLocaleString()}</span>;
}
