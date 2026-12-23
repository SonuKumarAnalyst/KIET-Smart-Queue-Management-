import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion as Motion } from "framer-motion";
import { User, Phone, QrCode } from "lucide-react";
import api from "../../services/api";
import toast from "react-hot-toast";
import { Button } from "../../components/ui";
import { pageTransition } from "../../lib/motion";

export default function GuestJoin() {
  const { sessionToken } = useParams();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
  }, []);

  useEffect(() => {
    if (!sessionToken) {
      setMessage("Invalid or expired QR session. Please scan the department QR code again.");
    }
  }, [sessionToken]);

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!sessionToken) return;

    try {
      setLoading(true);
      setMessage("");

      const guestToken = localStorage.getItem("guestToken");

      const res = await api.post(
        `/guest/join/${sessionToken}`,
        { name, phone },
        {
          headers: guestToken ? { "x-guest-token": guestToken } : {},
          withCredentials: true,
        }
      );

      if (res.data.guestToken) {
        localStorage.setItem("guestToken", res.data.guestToken);
      }

      toast.success("Your CampusFlow queue ticket is ready.");
      navigate("/guest/ticket");
    } catch (err) {
      setMessage(
        err.response?.data?.message || "Failed to join queue. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--bg-primary)]">
      {/* LEFT PANEL */}
      <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-12 bg-[#02324D] text-white overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <img
            src="/assets/kiet-campus.png"
            alt=""
            className="h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0" style={{ background: "var(--auth-overlay)" }} />
        </div>

        <div className="relative z-10 inline-flex w-fit items-center bg-white rounded-xl px-3 py-1.5 shadow-sm">
          <img
            src="/assets/kiet-university-logo.jpg"
            alt="KIET Deemed to be University"
            className="h-9 w-auto object-contain"
          />
        </div>

        <div className="relative z-10 max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#F36621]">
            Guest Queue Access
          </p>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-tight">
            Join the line. Keep your place.
          </h1>
          <p className="mt-4 text-sm text-white/75 leading-relaxed">
            Receive a live digital ticket on your phone and track your turn in
            real time without creating an account.
          </p>
        </div>

        <p className="relative z-10 text-xs text-white/55">
          KIET CampusFlow · KIET Deemed to be University, Ghaziabad
        </p>
      </div>

      {/* RIGHT FORM */}
      <div className="lg:col-span-6 flex items-center justify-center px-5 sm:px-10 py-12 cf-ambient-mesh">
        <Motion.div
          variants={pageTransition}
          initial="initial"
          animate="animate"
          className="cf-glass-strong w-full max-w-md p-7 sm:p-9"
        >
          <div className="flex items-center justify-between mb-6">
            <div className="bg-white rounded-xl px-2.5 py-1.5 border border-[var(--border-color)]">
              <img
                src="/assets/kiet-university-logo.jpg"
                alt="KIET University"
                className="h-7 w-auto object-contain"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F36621] bg-[var(--kiet-orange-soft)] px-2.5 py-1 rounded-full">
              <QrCode size={13} /> Guest Ticket
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            Join the department queue
          </h2>
          <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
            Optional visitor details help staff identify your turn.
          </p>

          {message && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] px-4 py-3 text-sm font-medium text-[var(--status-danger)]"
            >
              {message}
            </div>
          )}

          <form onSubmit={handleJoin} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Name <span className="text-[var(--text-tertiary)] font-normal">(optional)</span>
              </label>
              <div className="relative">
                <User
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                />
                <input
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="cf-input !pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-primary)] mb-1.5">
                Phone <span className="text-[var(--text-tertiary)] font-normal">(optional)</span>
              </label>
              <div className="relative">
                <Phone
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)] pointer-events-none"
                />
                <input
                  type="tel"
                  inputMode="tel"
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="cf-input !pl-10"
                />
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={loading}
              disabled={!sessionToken}
              className="w-full mt-2"
            >
              {loading ? "Joining queue…" : "Join Queue"}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-[var(--text-secondary)]">
            Your live ticket number and estimated wait appear immediately after joining.
          </p>
        </Motion.div>
      </div>
    </main>
  );
}
