export const readTheme = () =>
  typeof document !== "undefined" &&
  document.documentElement.classList.contains("dark");

export function setTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.classList.toggle("dark", isDark);
  try {
    localStorage.setItem("theme", isDark ? "dark" : "light");
  } catch {
    // Session-only fallback when storage is unavailable
  }
  window.dispatchEvent(new CustomEvent("app-theme-change", { detail: isDark }));
}

/**
 * Syncs with OS theme changes when the user has not explicitly saved a theme preference.
 */
export function initSystemThemeSync() {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = (event) => {
    try {
      if (!localStorage.getItem("theme")) {
        document.documentElement.classList.toggle("dark", event.matches);
        window.dispatchEvent(
          new CustomEvent("app-theme-change", { detail: event.matches })
        );
      }
    } catch {
      // Ignore storage access errors
    }
  };
  mq.addEventListener?.("change", handler);
  return () => mq.removeEventListener?.("change", handler);
}
