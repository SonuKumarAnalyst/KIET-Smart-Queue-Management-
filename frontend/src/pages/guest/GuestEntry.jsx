import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import axios from "axios";

export default function GuestEntry() {
  const { qrId } = useParams();
  const navigate = useNavigate();
  const hasRun = useRef(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    const enterViaQr = async () => {
      try {
        const res = await axios.get(
          `${import.meta.env.VITE_API_URL}/guest/entry/${qrId}`,
          { withCredentials: true }
        );
        const hashPath = res.data.redirectUrl.split("#")[1];
        navigate(hashPath, { replace: true });
      } catch (err) {
        setError(err.response?.data?.message || "This QR code has expired or is invalid.");
        window.setTimeout(() => navigate("/", { replace: true }), 2600);
      }
    };

    enterViaQr();
  }, [qrId, navigate]);

  return (
    <main
      className="min-h-screen flex items-center justify-center bg-[var(--bg-primary)] px-4"
      role="status"
      aria-live="polite"
    >
      <div className="cf-card max-w-md w-full p-8 text-center">
        <div className="inline-flex items-center bg-white rounded-xl px-3 py-1.5 border border-[var(--border-color)] mb-5">
          <img
            src="/assets/kiet-university-logo.jpg"
            alt="KIET Deemed to be University"
            className="h-8 w-auto object-contain"
          />
        </div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#F36621]">
          KIET CampusFlow · Guest Access
        </p>
        {error ? (
          <div className="mt-4 rounded-xl border border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] p-3.5 text-sm font-medium text-[var(--status-danger)]">
            {error}
          </div>
        ) : (
          <div className="mt-5 flex flex-col items-center gap-3">
            <div className="w-8 h-8 rounded-full border-2 border-[var(--border-color)] border-t-[#F36621] animate-spin" />
            <p className="text-sm text-[var(--text-secondary)]">
              Verifying department QR code…
            </p>
          </div>
        )}
      </div>
    </main>
  );
}
