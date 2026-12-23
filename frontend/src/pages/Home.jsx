import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  Users,
  ShieldCheck,
  Compass,
  FileCheck2,
  Sparkles,
  BarChart3,
  Bot,
  Activity,
  CheckCircle2,
  GitBranch,
  Radio,
} from "lucide-react";
import { Button, Badge, GlassCard, ProgressIndicator } from "../components/ui";
import {
  staggerContainer,
  staggerItem,
  pageTransition,
  fadeUp,
} from "../lib/motion";

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Discover",
    desc: "Browse every KIET department service with clear eligibility, location, and live availability.",
  },
  {
    step: "02",
    title: "Prepare",
    desc: "Verify required documents ahead of time with interactive checklists and private uploads.",
  },
  {
    step: "03",
    title: "Access",
    desc: "Join digital queues remotely, book time slots, or submit smart-routed service requests.",
  },
  {
    step: "04",
    title: "Track",
    desc: "Follow every response, verification, transfer, and counter call in real time.",
  },
];

const ROLES = [
  {
    name: "Students",
    eyebrow: "Self-Service & Live Tracking",
    desc: "Discover campus services, verify document readiness before visiting, submit smart-routed requests with CF reference IDs, track live queue positions, and ask the AI Campus Assistant.",
    icon: Users,
    highlights: [
      "Unified Service Directory & Live Availability",
      "Document Readiness Checklist & Request Tracking",
      "Real-Time Queues, Step Away & AI Assistant",
    ],
  },
  {
    name: "Department Staff",
    eyebrow: "Operations Command Centre",
    desc: "Manage live counter queues and incoming service requests from one workspace. Verify uploaded student documents, transfer requests across departments, broadcast updates, and toggle service availability.",
    icon: Clock,
    highlights: [
      "Department Request & Document Verification",
      "Cross-Department Transfer & Live Availability",
      "Multi-Counter Queues, QR Access & Dept. Intelligence",
    ],
  },
  {
    name: "Administrators",
    eyebrow: "Campus Service Intelligence",
    desc: "Oversee every department and service across KIET with real-time operational analytics, bottleneck detection, staff workload visibility, directional demand forecasts, and exportable reports.",
    icon: ShieldCheck,
    highlights: [
      "Executive KPIs & Period Comparisons",
      "Predictive Demand Forecasts & Bottlenecks",
      "Staff Workload, Audit Trail & CSV Export",
    ],
  },
];

const CAPABILITIES = [
  {
    icon: Compass,
    title: "Unified Campus Service Directory",
    desc: "Centralized catalog of department services with step-by-step instructions, schedules, and locations.",
  },
  {
    icon: FileCheck2,
    title: "Smart Document Readiness",
    desc: "Interactive checklists, private authenticated uploads, and staff verification with clear feedback.",
  },
  {
    icon: Radio,
    title: "Live Service Availability",
    desc: "Real-time Socket.IO operational status, configured working schedules, and temporary closure notes.",
  },
  {
    icon: GitBranch,
    title: "Smart Department Routing",
    desc: "Explainable routing recommendations and full-history cross-department request transfers.",
  },
  {
    icon: Bot,
    title: "Context-Aware AI Assistant",
    desc: "Grounded campus guidance powered by RAG and authorized live request and service context.",
  },
  {
    icon: BarChart3,
    title: "Service Intelligence & Forecasting",
    desc: "MongoDB-aggregated trends, queue peak hours, bottleneck alerts, and directional 7-day forecasts.",
  },
];

const PREVIEW_BARS = [38, 52, 64, 48, 82, 74, 90];

export default function Home() {
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");

  const scrollToHowItWorks = () => {
    document
      .getElementById("how-it-works")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Motion.main
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen bg-[var(--bg-primary)]"
    >
      {/* HERO SECTION */}
      <section className="relative overflow-hidden bg-[#01263A] text-white">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <img
            src="/assets/kiet-campus.png"
            alt=""
            fetchPriority="high"
            className="h-full w-full object-cover object-center opacity-28"
          />
          <div
            className="absolute inset-0"
            style={{ background: "var(--hero-overlay)" }}
          />
          {/* Controlled Ambient Gradient Orbs (strictly behind content) */}
          <div className="cf-orb absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#F36621]/18 blur-3xl" />
          <div className="cf-orb absolute bottom-0 left-1/4 w-80 h-80 rounded-full bg-sky-400/14 blur-3xl [animation-delay:4s]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-18 sm:py-24 lg:py-28">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* LEFT HERO COPY */}
            <Motion.div
              variants={fadeUp}
              initial="initial"
              animate="animate"
              className="lg:col-span-7"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 backdrop-blur-md px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white/90 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F36621] animate-pulse" />
                KIET Deemed to be University · Ghaziabad
              </div>

              <h1
                data-tour="hero-headline"
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06] text-white"
              >
                Your Campus.{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF8A4C] to-[#F36621]">
                  Connected.
                </span>
              </h1>

              <p className="mt-4 text-xs sm:text-sm font-bold uppercase tracking-[0.24em] text-[#FF8A4C]">
                Discover. Prepare. Access. Track.
              </p>

              <p className="mt-5 text-base sm:text-lg text-white/80 leading-relaxed max-w-2xl">
                Discover campus services, prepare documents, access digital
                queues and track every request through one unified platform built
                for KIET students, department staff, and administrators.
              </p>

              <div
                data-tour="hero-cta"
                className="mt-9 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5"
              >
                {token && role ? (
                  <Link to={`/${role}`}>
                    <Button variant="primary" size="lg" className="w-full sm:w-auto">
                      Open {role.charAt(0).toUpperCase() + role.slice(1)} Workspace
                      <ArrowRight size={17} />
                    </Button>
                  </Link>
                ) : (
                  <Link to="/login">
                    <Button variant="primary" size="lg" className="w-full sm:w-auto">
                      Explore CampusFlow
                      <ArrowRight size={17} />
                    </Button>
                  </Link>
                )}

                <Button
                  variant="secondary"
                  size="lg"
                  onClick={scrollToHowItWorks}
                  className="w-full sm:w-auto !bg-white/10 !text-white !border-white/20 hover:!bg-white/16 backdrop-blur-sm"
                >
                  How It Works
                </Button>

                {!token && (
                  <Link
                    to="/signup"
                    className="inline-flex items-center justify-center px-4 py-3 text-sm font-semibold text-white/80 hover:text-white transition-colors"
                  >
                    Create Account
                  </Link>
                )}
              </div>
            </Motion.div>

            {/* RIGHT GLASSMORPHIC PRODUCT VISUALIZATION (REPRESENTATIVE PREVIEW) */}
            <Motion.div
              data-tour="hero-preview"
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
              className="lg:col-span-5"
            >
              <GlassCard variant="navy" className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-xs font-bold tracking-wide text-white">
                      KIET CampusFlow Workspace
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/10 text-white/70">
                    Interface Preview
                  </span>
                </div>

                {/* Live Queue Preview Card */}
                <div className="rounded-xl bg-white/8 border border-white/12 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-white/60 font-medium">
                        Active Digital Queue
                      </p>
                      <p className="text-sm font-bold text-white mt-0.5">
                        Accounts &amp; Finance · Counter 2
                      </p>
                    </div>
                    <span className="font-mono text-sm font-bold px-2.5 py-1 rounded-lg bg-[#F36621] text-white">
                      #D003
                    </span>
                  </div>
                  <ProgressIndicator
                    value={72}
                    label="Queue Progress · Est. ~8 min"
                    showPercent
                    tone="orange"
                    className="[&_span]:text-white/85"
                  />
                </div>

                {/* Request & Availability Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-white/8 border border-white/12 p-3.5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-[#FF8A4C] font-semibold">
                        CF-2026-900001
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                        Verified
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-white">
                      Fee Receipt Request
                    </p>
                    <p className="text-[11px] text-white/65">
                      Document verified · In Progress
                    </p>
                  </div>

                  <div className="rounded-xl bg-white/8 border border-white/12 p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-white/65 font-medium">
                        Service Demand
                      </span>
                      <Sparkles size={13} className="text-[#FF8A4C]" aria-hidden="true" />
                    </div>
                    <div className="flex items-end gap-1.5 h-10 pt-1" aria-hidden="true">
                      {PREVIEW_BARS.map((h, i) => (
                        <div
                          key={i}
                          className={`flex-1 rounded-sm ${
                            i >= 5 ? "bg-[#F36621]" : "bg-sky-300/60"
                          }`}
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Live Availability Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/25 text-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Bonafide · Available
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/25 text-amber-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                    Exam Form · Busy
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-white/80">
                    <Activity size={11} className="text-[#FF8A4C]" />
                    AI Assistant Ready
                  </span>
                </div>
              </GlassCard>
            </Motion.div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section
        id="how-it-works"
        className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <Badge tone="orange" className="mb-3">
              How CampusFlow Works
            </Badge>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Four streamlined stages from discovery to resolution
            </h2>
          </div>
          <Link
            to="/about"
            className="text-sm font-semibold text-[#02324D] dark:text-sky-300 hover:text-[#F36621] inline-flex items-center gap-1.5 transition-colors"
          >
            Platform Architecture <ArrowRight size={15} />
          </Link>
        </div>

        <Motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
        >
          {WORKFLOW_STEPS.map((item) => (
            <Motion.div
              key={item.step}
              variants={staggerItem}
              className="cf-card cf-card-interactive p-6"
            >
              <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[var(--kiet-orange-soft)] text-[#F36621]">
                {item.step}
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-[var(--text-primary)]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
                {item.desc}
              </p>
            </Motion.div>
          ))}
        </Motion.div>
      </section>

      {/* ROLE WORKSPACES */}
      <section className="py-16 sm:py-22 px-4 sm:px-6 lg:px-8 bg-[var(--surface-card)] border-y border-[var(--border-color)]">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl mb-12">
            <Badge tone="navy" className="mb-3">
              Role-Based Workspaces
            </Badge>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Purpose-built for every member of campus
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)]">
              Dedicated, permission-scoped interfaces tailored for KIET students,
              department staff, and university administrators.
            </p>
          </div>

          <Motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-60px" }}
            className="grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {ROLES.map((item) => {
              const Icon = item.icon;
              return (
                <Motion.div
                  key={item.name}
                  variants={staggerItem}
                  className="cf-card cf-card-interactive p-6 sm:p-7 flex flex-col bg-[var(--bg-primary)]"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#02324D] text-white flex items-center justify-center mb-5 shadow-xs">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#F36621]">
                    {item.eyebrow}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
                    {item.name}
                  </h3>
                  <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed flex-1">
                    {item.desc}
                  </p>
                  <ul className="mt-6 pt-5 border-t border-[var(--border-color)] space-y-2.5">
                    {item.highlights.map((h) => (
                      <li
                        key={h}
                        className="flex items-center gap-2 text-xs font-medium text-[var(--text-primary)]"
                      >
                        <CheckCircle2 size={14} className="text-[#F36621] shrink-0" />
                        {h}
                      </li>
                    ))}
                  </ul>
                </Motion.div>
              );
            })}
          </Motion.div>
        </div>
      </section>

      {/* CORE CAPABILITIES */}
      <section className="py-16 sm:py-22 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="max-w-2xl mb-12">
          <Badge tone="orange" className="mb-3">
            Intelligent Platform Capabilities
          </Badge>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Engineered for dependable campus operations
          </h2>
          <p className="mt-2.5 text-sm sm:text-base text-[var(--text-secondary)]">
            Every module is connected in real time—from service discovery and
            document readiness to predictive service intelligence.
          </p>
        </div>

        <Motion.div
          variants={staggerContainer}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-60px" }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <Motion.div
                key={cap.title}
                variants={staggerItem}
                className="cf-card cf-card-interactive p-6"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--kiet-orange-soft)] text-[#F36621] flex items-center justify-center mb-4">
                  <Icon size={19} aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                  {cap.title}
                </h3>
                <p className="mt-1.5 text-sm text-[var(--text-secondary)] leading-relaxed">
                  {cap.desc}
                </p>
              </Motion.div>
            );
          })}
        </Motion.div>
      </section>

      {/* FINAL CALL TO ACTION */}
      <section className="pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="relative overflow-hidden rounded-3xl bg-[#02324D] text-white p-8 sm:p-12 shadow-[var(--shadow-lg)]">
          <div className="cf-ambient-mesh absolute inset-0 pointer-events-none" aria-hidden="true" />
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF8A4C]">
                Get Started
              </p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold">
                Ready to experience connected campus services?
              </h2>
              <p className="mt-2 text-sm text-white/75">
                Sign in with your KIET student, staff, or administrator account to
                open your personalized CampusFlow workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              <Link to={token && role ? `/${role}` : "/login"}>
                <Button variant="primary" size="lg">
                  {token && role ? "Open Workspace" : "Sign in"}{" "}
                  <ArrowRight size={16} />
                </Button>
              </Link>
              {!token && (
                <Link to="/signup">
                  <Button
                    variant="secondary"
                    size="lg"
                    className="!bg-white/10 !text-white !border-white/20 hover:!bg-white/15 backdrop-blur-sm"
                  >
                    Create Account
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    </Motion.main>
  );
}
