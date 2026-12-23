import { useEffect, useState } from "react";
import { FlaskConical } from "lucide-react";
import { getPublicDemoStatus } from "../services/demo";

function readLocalDemoFlag() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    return Boolean(user?.isDemo);
  } catch {
    return false;
  }
}

export default function DemoModeBanner() {
  const [visible, setVisible] = useState(() => readLocalDemoFlag());

  useEffect(() => {
    let active = true;
    getPublicDemoStatus()
      .then((res) => {
        if (active && res?.demoModeEnabled) {
          setVisible(true);
        }
      })
      .catch(() => {
        // Ignore if backend is offline
      });
    return () => {
      active = false;
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="Demo Environment Active"
      className="fixed bottom-4 left-4 z-[85] pointer-events-none select-none"
    >
      <div className="cf-glass-navy !rounded-full inline-flex items-center gap-2 px-3.5 py-1.5 text-white border border-[#F36621]/55 text-[11px] font-bold tracking-wide">
        <FlaskConical size={13} className="text-[#F36621] shrink-0" aria-hidden="true" />
        <span>DEMO ENVIRONMENT — SAMPLE DATA</span>
      </div>
    </div>
  );
}
