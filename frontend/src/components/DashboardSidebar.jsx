import React, { useState } from "react";
import { LogOut, Menu, Search, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import ThemeToggle from "./ThemeToggle";
import NotificationCenter from "./NotificationCenter";
import { logoutUser } from "../services/auth";

const DashboardSidebar = ({ title, subtitle, tabs, activeTab, setActiveTab }) => {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const storedUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("user") || "{}");
    } catch {
      return {};
    }
  })();

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {
      // Proceed with local sign-out even if server logout fails
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("role");
      localStorage.removeItem("user");
      navigate("/");
    }
  };

  const openCommandPalette = () => {
    window.dispatchEvent(new CustomEvent("open-command-palette"));
  };

  const handleTabClick = (tab) => {
    if (tab.id === "profile") {
      navigate("/profile");
    } else {
      setActiveTab(tab.id);
    }
    setIsOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--sidebar-bg)] text-white">
      {/* BRAND HEADER */}
      <div className="px-5 pt-5 pb-4 border-b border-[var(--sidebar-border)]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-3 text-left group cursor-pointer"
          >
            <div className="bg-white rounded-lg px-2 py-1 shadow-xs shrink-0">
              <img
                src="/assets/kiet-university-logo.jpg"
                alt="KIET Deemed to be University"
                className="h-7 w-auto object-contain"
              />
            </div>
          </button>
          <div className="flex items-center gap-1.5">
            <NotificationCenter
              role={storedUser?.role || "student"}
              onSelectTab={setActiveTab}
            />
            <ThemeToggle variant="sidebar" />
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close navigation menu"
              className="md:hidden p-2 rounded-lg text-white/75 hover:text-white hover:bg-white/10"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center gap-1.5">
            <span className="font-display font-bold text-sm tracking-tight text-white">
              KIET CampusFlow
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#F36621]" aria-hidden="true" />
          </div>
          <p className="text-xs text-white/65 mt-0.5 truncate">
            {subtitle || title}
          </p>
        </div>

        {/* QUICK SEARCH TRIGGER */}
        <button
          type="button"
          onClick={openCommandPalette}
          className="mt-4 w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/12 border border-white/10 text-xs text-white/75 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Search size={14} aria-hidden="true" />
            Quick jump…
          </span>
          <kbd className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-white/10 text-white/80">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* NAV ITEMS */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 custom-scrollbar" aria-label="Workspace navigation">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab)}
              aria-current={isActive ? "page" : undefined}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                isActive
                  ? "text-white"
                  : "text-[var(--sidebar-text)] hover:text-white hover:bg-[var(--sidebar-bg-hover)]"
              }`}
            >
              {isActive && (
                <Motion.span
                  layoutId="cf-sidebar-active"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#F36621] to-[#E55814] shadow-[0_6px_18px_rgba(243,102,33,0.34)]"
                />
              )}
              <Icon size={18} className="relative z-10 shrink-0" aria-hidden="true" />
              <span className="relative z-10 truncate flex-1 text-left">{tab.label}</span>
              {tab.badge > 0 && (
                <span className="relative z-10 px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-white/20 text-white">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* USER & LOGOUT FOOTER */}
      <div className="p-3 border-t border-[var(--sidebar-border)] space-y-2">
        {storedUser?.fullName && (
          <div className="px-3 py-2 rounded-xl bg-white/6 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#F36621] text-white font-bold text-xs flex items-center justify-center shrink-0">
              {storedUser.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {storedUser.fullName}
              </p>
              <p className="text-[11px] text-white/60 capitalize truncate">
                {storedUser.role || localStorage.getItem("role")}
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 transition-colors cursor-pointer"
        >
          <LogOut size={18} aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* MOBILE TOP BAR */}
      <div className="md:hidden fixed top-0 left-0 right-0 z-40 h-16 bg-[var(--sidebar-bg)]/95 backdrop-blur-md text-white border-b border-[var(--sidebar-border)] px-4 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="bg-white rounded-md px-1.5 py-0.5 shrink-0">
            <img
              src="/assets/kiet-university-logo.jpg"
              alt="KIET University"
              className="h-6 w-auto object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm leading-tight truncate">
              KIET CampusFlow
            </p>
            <p className="text-[11px] text-white/65 truncate">{title}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggle variant="sidebar" />
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl border border-white/15 bg-white/10 text-white"
          >
            <Menu size={20} />
          </button>
        </div>
      </div>

      {/* DESKTOP FIXED SIDEBAR */}
      <aside className="hidden md:block fixed inset-y-0 left-0 z-40 w-64 border-r border-[var(--sidebar-border)] shadow-sm">
        {sidebarContent}
      </aside>

      {/* MOBILE DRAWER */}
      <AnimatePresence>
        {isOpen && (
          <>
            <Motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-[#02324D]/60 backdrop-blur-xs z-50 md:hidden"
            />
            <Motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] md:hidden shadow-2xl"
            >
              {sidebarContent}
            </Motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};

export default React.memo(DashboardSidebar);
