import { Link } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { Users, Clock, ShieldCheck, ArrowLeft, ArrowRight } from "lucide-react";
import { Button, Badge } from "../components/ui";
import { pageTransition } from "../lib/motion";

export default function About() {
  return (
    <Motion.main
      variants={pageTransition}
      initial="initial"
      animate="animate"
      className="min-h-screen bg-[var(--bg-primary)] py-12 sm:py-16 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-5xl mx-auto space-y-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[#F36621] transition-colors"
        >
          <ArrowLeft size={16} /> Back to Home
        </Link>

        {/* HERO CARD */}
        <section className="cf-card overflow-hidden">
          <div className="relative h-56 sm:h-72 bg-[#02324D]">
            <img
              src="/assets/kiet-campus.png"
              alt="KIET Deemed to be University Campus, Ghaziabad"
              className="h-full w-full object-cover opacity-50"
              loading="lazy"
            />
            <div
              className="absolute inset-0"
              style={{ background: "var(--hero-overlay)" }}
            />
            <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <Badge tone="orange" className="mb-2.5 !bg-[#F36621] !text-white !border-transparent">
                  KIET Deemed to be University · Ghaziabad
                </Badge>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                  About KIET CampusFlow
                </h1>
              </div>
              <div className="bg-white rounded-xl px-3 py-1.5 shadow-sm">
                <img
                  src="/assets/kiet-university-logo.jpg"
                  alt="KIET University Logo"
                  className="h-8 w-auto object-contain"
                />
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-widest text-[#F36621] mb-2">
              Discover. Prepare. Access. Track.
            </p>
            <p className="text-base text-[var(--text-secondary)] leading-relaxed max-w-3xl">
              <strong className="text-[var(--text-primary)]">KIET CampusFlow</strong>{" "}
              is the Unified Campus Service Management Platform for KIET Deemed
              to be University, Ghaziabad, Uttar Pradesh, India. It replaces
              manual, paper-based queues with a real-time digital service
              workflow that reduces crowding, improves transparency, and
              respects everyone&apos;s time on campus.
            </p>
          </div>
        </section>

        {/* THREE PILLARS */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="cf-card p-6">
            <div className="w-10 h-10 rounded-xl bg-[#02324D] text-white flex items-center justify-center mb-4">
              <Users size={19} />
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Student-Centric Access
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
              Students join queues from anywhere on campus, track live counter
              progress, step away briefly without losing their spot, book
              appointments, and submit remote support queries.
            </p>
          </div>

          <div className="cf-card p-6">
            <div className="w-10 h-10 rounded-xl bg-[#F36621] text-white flex items-center justify-center mb-4">
              <Clock size={19} />
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Operational Efficiency
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
              Department staff manage queues in real time, review emergency
              priority proofs, transfer tickets smoothly between offices, run
              video consultations, and generate daily guest QR codes.
            </p>
          </div>

          <div className="cf-card p-6">
            <div className="w-10 h-10 rounded-xl bg-[#02324D] text-white flex items-center justify-center mb-4">
              <ShieldCheck size={19} />
            </div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Administrative Oversight
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)] leading-relaxed">
              Administrators manage campus departments and staff rosters, review
              live analytics and student feedback sentiment, balance department
              loads, and maintain a complete audit trail.
            </p>
          </div>
        </section>

        {/* BOTTOM CTA */}
        <div className="cf-card p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Start using KIET CampusFlow
            </h3>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">
              Sign in or create an account to access your campus workspace.
            </p>
          </div>
          <div className="flex gap-3">
            <Link to="/login">
              <Button variant="primary">
                Sign in <ArrowRight size={15} />
              </Button>
            </Link>
            <Link to="/signup">
              <Button variant="secondary">Create Account</Button>
            </Link>
          </div>
        </div>
      </div>
    </Motion.main>
  );
}
