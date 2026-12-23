import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, User, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { signupUser } from "../services/auth";
import { Button } from "../components/ui";
import { pageTransition } from "../lib/motion";
import toast from "react-hot-toast";

export default function Signup() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "",
  });

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError("");
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.email.trim() || form.password.length < 6 || !form.role) {
      setError("Please fill all fields. Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      await signupUser(form);
      toast.success("Account created! Please sign in.");
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-primary)]">
      {/* LEFT INSTITUTIONAL PANEL */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative flex-col justify-between p-12 bg-[#02324D] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <img
            src="/assets/kiet-campus.png"
            alt=""
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0" style={{ background: "var(--auth-overlay)" }} />
        </div>

        <div className="relative z-10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-sm font-medium text-white transition-colors cursor-pointer"
          >
            <ArrowLeft size={16} /> Back to Home
          </button>
          <div className="bg-white rounded-xl px-3 py-1.5 shadow-sm">
            <img
              src="/assets/kiet-university-logo.jpg"
              alt="KIET Deemed to be University"
              className="h-9 w-auto object-contain"
            />
          </div>
        </div>

        <div className="relative z-10 max-w-lg">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#F36621]">
            KIET CampusFlow
          </p>
          <h1 className="mt-3 font-display text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight">
            One platform. Every campus service.
          </h1>
          <p className="mt-4 text-sm text-white/75 leading-relaxed">
            Register your KIET CampusFlow account to join digital service
            queues, schedule department visits, and track requests in real time.
          </p>

          <div className="mt-8 inline-flex items-center gap-3 rounded-xl border border-white/15 bg-white/8 px-4 py-3 text-xs text-white/85">
            <ShieldCheck size={18} className="text-[#F36621] shrink-0" />
            Role-based access for KIET students and department staff.
          </div>
        </div>

        <p className="relative z-10 text-xs text-white/55">
          KIET Deemed to be University · Ghaziabad, Uttar Pradesh, India
        </p>
      </div>

      {/* RIGHT FORM PANEL */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-5 sm:px-10 py-12 relative cf-ambient-mesh">
        <button
          type="button"
          onClick={() => navigate("/")}
          className="lg:hidden absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--border-color)] bg-[var(--surface-card)] text-xs font-semibold text-[var(--text-primary)]"
        >
          <ArrowLeft size={15} /> Home
        </button>

        <Motion.div
          variants={pageTransition}
          initial="initial"
          animate="animate"
          className="w-full max-w-md mx-auto"
        >
          <div className="cf-glass-strong p-7 sm:p-9">
            <div className="inline-flex items-center bg-white rounded-xl px-2.5 py-1.5 border border-[var(--border-color)] mb-6">
              <img
                src="/assets/kiet-university-logo.jpg"
                alt="KIET Deemed to be University"
                className="h-8 w-auto object-contain"
              />
            </div>

            <p className="text-xs font-bold uppercase tracking-widest text-[#F36621]">
              Create Account
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Join KIET CampusFlow
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Set up your university profile to get started.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSignup} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="signup-name"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Full name
                </label>
                <div className="relative">
                  <User
                    size={16}
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                  />
                  <input
                    id="signup-name"
                    name="fullName"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={form.fullName}
                    onChange={handleChange}
                    required
                    className="cf-input !pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                  />
                  <input
                    id="signup-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@kiet.edu"
                    value={form.email}
                    onChange={handleChange}
                    required
                    className="cf-input !pl-10"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <LockKeyhole
                    size={16}
                    aria-hidden="true"
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                  />
                  <input
                    id="signup-password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 6 characters"
                    value={form.password}
                    onChange={handleChange}
                    minLength={6}
                    required
                    className="cf-input !pl-10 !pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-role"
                  className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5"
                >
                  Account role
                </label>
                <select
                  id="signup-role"
                  name="role"
                  value={form.role}
                  onChange={handleChange}
                  required
                  className="cf-input"
                >
                  <option value="" disabled>
                    Select your role
                  </option>
                  <option value="student">Student</option>
                  <option value="staff">Staff</option>
                </select>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                disabled={
                  !form.fullName ||
                  !form.email ||
                  form.password.length < 6 ||
                  !form.role
                }
                className="w-full mt-2"
              >
                {loading ? "Creating account…" : "Create account"}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
              Already registered?{" "}
              <button
                type="button"
                onClick={() => navigate("/login")}
                className="font-semibold text-[#F36621] hover:underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          </div>
        </Motion.div>
      </div>
    </main>
  );
}
