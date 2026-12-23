import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  Search,
  Home,
  Info,
  LogIn,
  UserPlus,
  LayoutDashboard,
  User,
  Moon,
  Sun,
  QrCode,
  CornerDownLeft,
  Compass,
  HelpCircle,
  Sparkles,
} from "lucide-react";
import { modalBackdrop, modalPanel } from "../../lib/motion";
import { readTheme, setTheme } from "../../lib/theme";

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery("");
        setSelectedIndex(0);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpenEvent = () => {
      setOpen(true);
      setQuery("");
      setSelectedIndex(0);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("open-command-palette", onOpenEvent);
    };
  }, []);

  const commands = (() => {
    if (!open) return [];
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    const isDark = readTheme();
    const list = [
      { id: "home", label: "Go to Home", group: "Navigation", icon: Home, action: () => navigate("/") },
      { id: "about", label: "About KIET CampusFlow", group: "Navigation", icon: Info, action: () => navigate("/about") },
    ];

    if (token && role) {
      list.push(
        {
          id: "dashboard",
          label: `Open ${role.charAt(0).toUpperCase() + role.slice(1)} Workspace`,
          group: "Workspace",
          icon: LayoutDashboard,
          action: () => navigate(`/${role}`),
        },
        {
          id: "profile",
          label: "My Profile & Account",
          group: "Workspace",
          icon: User,
          action: () => navigate("/profile"),
        }
      );
      if (role === "student") {
        list.push(
          {
            id: "student-services",
            label: "Browse Campus Services",
            group: "Student",
            icon: Compass,
            action: () => navigate("/student", { state: { tab: "services" } }),
          },
          {
            id: "student-helpdesk",
            label: "My Service Requests",
            group: "Student",
            icon: HelpCircle,
            action: () => navigate("/student", { state: { tab: "helpdesk" } }),
          },
          {
            id: "student-assistant",
            label: "Open AI Campus Assistant",
            group: "Student",
            icon: Sparkles,
            action: () =>
              window.dispatchEvent(new CustomEvent("open-campus-assistant")),
          }
        );
      }
      if (role === "staff") {
        list.push({
          id: "staff-qr",
          label: "Department QR Access Code",
          group: "Workspace",
          icon: QrCode,
          action: () => navigate("/staff/qr-scanner"),
        });
      }
    } else {
      list.push(
        { id: "login", label: "Sign In", group: "Account", icon: LogIn, action: () => navigate("/login") },
        { id: "signup", label: "Create Account", group: "Account", icon: UserPlus, action: () => navigate("/signup") }
      );
    }

    list.push({
      id: "theme",
      label: isDark ? "Switch to Light Theme" : "Switch to Dark Theme",
      group: "Preferences",
      icon: isDark ? Sun : Moon,
      action: () => setTheme(isDark ? "light" : "dark"),
    });

    return list;
  })();

  const q = query.trim().toLowerCase();
  const filtered = !q
    ? commands
    : commands.filter(
        (c) =>
          c.label.toLowerCase().includes(q) || c.group.toLowerCase().includes(q)
      );

  const handleSelect = (item) => {
    setOpen(false);
    item.action();
  };

  const handleInputKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) =>
        filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[selectedIndex]) {
      e.preventDefault();
      handleSelect(filtered[selectedIndex]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <Motion.div
          variants={modalBackdrop}
          initial="initial"
          animate="animate"
          exit="exit"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[200] flex items-start justify-center pt-[14vh] bg-[#02324D]/55 backdrop-blur-xs px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Quick command palette"
        >
          <Motion.div
            variants={modalPanel}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg cf-glass-strong overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-color)]">
              <Search size={18} className="text-[var(--text-secondary)] shrink-0" />
              <input
                autoFocus
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Jump to workspace, profile, or toggle theme…"
                className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
              <kbd className="hidden sm:inline-flex px-2 py-0.5 text-[11px] font-semibold rounded border border-[var(--border-color)] text-[var(--text-secondary)]">
                ESC
              </kbd>
            </div>

            <div className="max-h-72 overflow-y-auto p-2 custom-scrollbar">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--text-secondary)]">
                  No matching commands found.
                </p>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIndex(idx)}
                      onClick={() => handleSelect(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-sm transition-colors ${
                        active
                          ? "bg-[#F36621]/10 text-[#F36621] font-semibold"
                          : "text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon size={16} aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      <span className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
                        {item.group}
                        {active && <CornerDownLeft size={13} />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
