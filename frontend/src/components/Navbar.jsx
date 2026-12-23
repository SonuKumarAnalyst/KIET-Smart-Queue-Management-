import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Menu, X, ArrowRight, LayoutDashboard, LogOut } from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import ThemeToggle from "./ThemeToggle";
import { Button } from "./ui";
import { logoutUser } from "../services/auth";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");
  const isLoggedIn = Boolean(token);

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session regardless
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("user");
      setOpen(false);
      navigate("/");
    }
  };

  const navItems = [
    { name: "Overview", path: "/" },
    { name: "Campus Map", path: "/campus-map" },
    { name: "Live Display", path: "/display" },
    { name: "About", path: "/about" },
  ];

  return (
    <nav className="sticky top-0 z-50 cf-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-18">
          {/* BRAND */}
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <div className="bg-white rounded-lg px-2 py-1 border border-[var(--border-color)] shadow-xs shrink-0">
              <img
                src="/assets/kiet-university-logo.jpg"
                alt="KIET Deemed to be University"
                className="h-8 w-auto object-contain"
              />
            </div>
            <div className="hidden sm:block min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold text-base text-[var(--text-primary)] tracking-tight">
                  KIET CampusFlow
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-[#F36621]" aria-hidden="true" />
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-none mt-0.5">
                Unified Campus Service Platform
              </p>
            </div>
          </Link>

          {/* DESKTOP NAV */}
          <div className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                    active
                      ? "text-[#F36621] bg-[var(--kiet-orange-soft)] font-semibold"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          {/* RIGHT ACTIONS */}
          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />

            {isLoggedIn ? (
              <>
                <Button
                  variant="navy"
                  size="sm"
                  onClick={() => navigate(`/${role || "student"}`)}
                >
                  <LayoutDashboard size={15} />
                  Workspace
                </Button>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  <LogOut size={15} />
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:text-[#F36621] transition-colors"
                >
                  Sign in
                </Link>
                <Link to="/signup">
                  <Button variant="primary" size="sm">
                    Get started <ArrowRight size={15} />
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* MOBILE MENU BUTTON */}
          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Close navigation" : "Open navigation"}
              className="p-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] text-[var(--text-primary)]"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE DROPDOWN */}
      <AnimatePresence>
        {open && (
          <Motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="md:hidden overflow-hidden border-t border-[var(--border-color)] bg-[var(--surface-card)]"
          >
            <div className="px-4 py-4 space-y-2">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setOpen(false)}
                  className={`block px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    location.pathname === item.path
                      ? "bg-[var(--kiet-orange-soft)] text-[#F36621] font-semibold"
                      : "text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
                  }`}
                >
                  {item.name}
                </Link>
              ))}

              <div className="pt-3 mt-2 border-t border-[var(--border-color)] flex flex-col gap-2">
                {isLoggedIn ? (
                  <>
                    <Button
                      variant="navy"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/${role || "student"}`);
                      }}
                    >
                      <LayoutDashboard size={16} /> Open {role} workspace
                    </Button>
                    <Button variant="dangerOutline" onClick={handleLogout}>
                      <LogOut size={16} /> Sign out
                    </Button>
                  </>
                ) : (
                  <div className="grid grid-cols-2 gap-2.5">
                    <Link to="/login" onClick={() => setOpen(false)}>
                      <Button variant="secondary" className="w-full">
                        Sign in
                      </Button>
                    </Link>
                    <Link to="/signup" onClick={() => setOpen(false)}>
                      <Button variant="primary" className="w-full">
                        Get started
                      </Button>
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
