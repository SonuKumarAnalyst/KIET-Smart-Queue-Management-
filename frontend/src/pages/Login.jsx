import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, CheckCircle2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { loginUser } from "../services/auth";
import { reconnectSocket } from "../services/socket";
import { Button } from "../components/ui";
import { pageTransition } from "../lib/motion";

export default function Login() {
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError("");
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError("Please enter your email address and password.");
      return;
    }

    try {
      setLoading(true);
      setError("");

      const data = await loginUser(form);

      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.user.role);
      localStorage.setItem("user", JSON.stringify(data.user));

      reconnectSocket();

      if (data.user.role === "student") navigate("/student");
      else if (data.user.role === "staff") navigate("/staff");
      else if (data.user.role === "admin") navigate("/admin");
      else navigate("/");
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password.");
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
            Discover. Prepare. Access. Track.
          </p>
          <h1 className="mt-3 font-display text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight">
            Unified campus services, without the physical wait.
          </h1>
          <p className="mt-4 text-sm text-white/75 leading-relaxed">
            KIET CampusFlow connects students, department staff, and
            administrators across KIET Deemed to be University, Ghaziabad.
          </p>

          <ul className="mt-8 space-y-3 text-sm text-white/85">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-[#F36621] shrink-0" />
              Real-time digital service queues &amp; live counter tracking
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-[#F36621] shrink-0" />
              Scheduled appointments &amp; remote helpdesk resolution
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 size={16} className="text-[#F36621] shrink-0" />
              Instant status alerts and staff video consultations
            </li>
          </ul>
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
              KIET CampusFlow
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              Welcome back
            </h2>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              Sign in with your university credentials to continue.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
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
                    id="login-email"
                    type="email"
                    name="email"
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
                  htmlFor="login-password"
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
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={form.password}
                    onChange={handleChange}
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

              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                disabled={!form.email || !form.password}
                className="w-full mt-2"
              >
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
              New to KIET CampusFlow?{" "}
              <button
                type="button"
                onClick={() => navigate("/signup")}
                className="font-semibold text-[#F36621] hover:underline cursor-pointer"
              >
                Create an account
              </button>
            </p>
          </div>
        </Motion.div>
      </div>
    </main>
  );
}
