import { useEffect, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";

const SIZES = {
  sm: 38,
  md: 58,
  lg: 74,
};

/**
 * KIET FlowBot — Expressive, lightweight animated SVG robot mascot.
 * Features cursor-tracking eyes, natural blinking, live mood expressions,
 * and automatic prefers-reduced-motion compliance.
 */
export default function FlowBotAvatar({
  mood = "idle",
  size = "md",
  trackCursor = true,
  audioLevel = 0,
  className = "",
}) {
  const wrapRef = useRef(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);

  const px = SIZES[size] || SIZES.md;

  // Natural periodic blink
  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return;

    let blinkTimer;
    const interval = setInterval(() => {
      setIsBlinking(true);
      blinkTimer = setTimeout(() => setIsBlinking(false), 150);
    }, 4200);

    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimer);
    };
  }, []);

  // Subtle cursor-tracking pupils (rAF-throttled)
  useEffect(() => {
    if (!trackCursor || typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduced) return;

    let rafId = 0;
    const handleMove = (e) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        const el = wrapRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const maxOffset = 3.2;
        const scale = Math.min(1, dist / 240);
        setEyeOffset({
          x: (dx / dist) * maxOffset * scale,
          y: (dy / dist) * maxOffset * scale,
        });
      });
    };

    window.addEventListener("pointermove", handleMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handleMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [trackCursor]);

  const isListening = mood === "listening";
  const isThinking = mood === "thinking";
  const isHappy = mood === "happy";
  const isGreeting = mood === "greeting";
  const isEmpathetic = mood === "empathetic";
  const safeLevel = Math.min(1, Math.max(0, Number(audioLevel) || 0));
  const isSpeaking = mood === "speaking" || safeLevel > 0.04;

  const eyeColor = isEmpathetic
    ? "#FBBF24"
    : isListening || isSpeaking
    ? "#FF8A4C"
    : isHappy
    ? "#34D399"
    : "#38BDF8";

  // 5-bar real-time lip-sync equalizer bar heights
  const barMultipliers = [0.55, 0.85, 1.0, 0.85, 0.55];
  const barXs = [32.5, 36.2, 40, 43.8, 47.5];

  return (
    <Motion.div
      ref={wrapRef}
      animate={
        isListening
          ? { y: [0, -2, 0], rotate: -4 }
          : isSpeaking
          ? { y: [0, -2 - safeLevel * 2.5, 0], rotate: 0 }
          : isThinking
          ? { y: [0, -2, 0], rotate: 0 }
          : isHappy || isGreeting
          ? { y: [0, -4, 0], rotate: 0 }
          : { y: [0, -3, 0], rotate: 0 }
      }
      transition={{
        duration: isSpeaking ? 0.28 : isThinking ? 1.1 : 3.2,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      style={{ width: px, height: px }}
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Audio-reactive speaking glow ring */}
      {isSpeaking && (
        <span
          className="absolute inset-0 rounded-full border-2 border-[#F36621]/70 pointer-events-none transition-transform duration-75"
          style={{
            transform: `scale(${(1.06 + safeLevel * 0.36).toFixed(2)})`,
            opacity: 0.35 + safeLevel * 0.55,
          }}
        />
      )}
      {/* Listening audio pulse rings */}
      {isListening && (
        <>
          <Motion.span
            initial={{ scale: 0.85, opacity: 0.7 }}
            animate={{ scale: 1.45, opacity: 0 }}
            transition={{ duration: 1.2, repeat: Infinity, ease: "easeOut" }}
            className="absolute inset-0 rounded-full border-2 border-[#F36621]"
          />
          <Motion.span
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={{ scale: 1.7, opacity: 0 }}
            transition={{ duration: 1.2, repeat: Infinity, delay: 0.4, ease: "easeOut" }}
            className="absolute inset-0 rounded-full border border-[#FF8A4C]"
          />
        </>
      )}

      <svg
        viewBox="0 0 80 80"
        width={px}
        height={px}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_6px_14px_rgba(2,50,77,0.34)]"
      >
        <defs>
          <linearGradient id="fb-shell" x1="16" y1="14" x2="64" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0A4668" />
            <stop offset="55%" stopColor="#02324D" />
            <stop offset="100%" stopColor="#012033" />
          </linearGradient>
          <linearGradient id="fb-visor" x1="20" y1="26" x2="60" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#071929" />
            <stop offset="100%" stopColor="#0B263D" />
          </linearGradient>
          <linearGradient id="fb-orange" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF8A4C" />
            <stop offset="100%" stopColor="#F36621" />
          </linearGradient>
        </defs>

        {/* Soft hover shadow beneath robot */}
        <ellipse cx="40" cy="74" rx="18" ry="3.5" fill="rgba(2, 50, 77, 0.22)" />

        {/* Antenna stem & glowing KIET Orange beacon */}
        <line x1="40" y1="18" x2="40" y2="10" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
        <Motion.circle
          cx="40"
          cy="8"
          r="4.2"
          fill="url(#fb-orange)"
          animate={
            isThinking || isListening
              ? { scale: [1, 1.3, 1], opacity: [0.85, 1, 0.85] }
              : { opacity: [0.85, 1, 0.85] }
          }
          transition={{ duration: isThinking ? 0.7 : 2.2, repeat: Infinity }}
          style={{ transformOrigin: "40px 8px" }}
        />

        {/* Side ear pods */}
        <rect x="10" y="31" width="6" height="14" rx="3" fill="url(#fb-orange)" />
        <rect x="64" y="31" width="6" height="14" rx="3" fill="url(#fb-orange)" />

        {/* Robot Head */}
        <rect
          x="15"
          y="18"
          width="50"
          height="38"
          rx="16"
          fill="url(#fb-shell)"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1.4"
        />

        {/* Specular highlight on forehead */}
        <path
          d="M25 22.5H55"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Glass Visor */}
        <rect
          x="21"
          y="25"
          width="38"
          height="23"
          rx="10"
          fill="url(#fb-visor)"
          stroke="rgba(56,189,248,0.28)"
          strokeWidth="1.2"
        />

        {/* Thinking visor scan beam */}
        {isThinking && (
          <Motion.rect
            x="23"
            y="27"
            width="10"
            height="19"
            rx="5"
            fill="rgba(243, 102, 33, 0.35)"
            animate={{ x: [23, 47, 23] }}
            transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          />
        )}

        {/* Expressive Eyes */}
        <g transform={`translate(${eyeOffset.x.toFixed(2)}, ${eyeOffset.y.toFixed(2)})`}>
          {isHappy || isGreeting ? (
            <>
              <path
                d="M27.5 36.5C29 33 33 33 34.5 36.5"
                stroke={eyeColor}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M45.5 36.5C47 33 51 33 52.5 36.5"
                stroke={eyeColor}
                strokeWidth="2.8"
                strokeLinecap="round"
              />
            </>
          ) : isBlinking ? (
            <>
              <line x1="27.5" y1="36.5" x2="34.5" y2="36.5" stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" />
              <line x1="45.5" y1="36.5" x2="52.5" y2="36.5" stroke={eyeColor} strokeWidth="2.6" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx="31" cy="36" r={isListening ? 4.3 : 3.8} fill={eyeColor} />
              <circle cx="49" cy="36" r={isListening ? 4.3 : 3.8} fill={eyeColor} />
              <circle cx="32.2" cy="34.7" r="1.2" fill="#FFFFFF" />
              <circle cx="50.2" cy="34.7" r="1.2" fill="#FFFFFF" />
            </>
          )}
        </g>

        {/* Subtle mouth smile / real-time audio-reactive lip-sync equalizer */}
        {isSpeaking ? (
          <g>
            {barXs.map((bx, i) => {
              const h = Math.max(1.8, (1.8 + safeLevel * 5.2) * barMultipliers[i]);
              return (
                <rect
                  key={bx}
                  x={bx - 1.1}
                  y={43.5 - h / 2}
                  width="2.2"
                  height={h}
                  rx="1.1"
                  fill="#FF8A4C"
                />
              );
            })}
          </g>
        ) : isEmpathetic ? (
          <path d="M36 44H44" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path
            d="M35.5 43C37.5 45 42.5 45 44.5 43"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        )}

        {/* Compact Torso + Glowing Chest Core */}
        <path
          d="M27 57C27 54.8 28.8 53 31 53H49C51.2 53 53 54.8 53 57V64C53 67.3 50.3 70 47 70H33C29.7 70 27 67.3 27 64V57Z"
          fill="url(#fb-shell)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.2"
        />
        <rect x="35.5" y="59" width="9" height="4.5" rx="2.25" fill="url(#fb-orange)" />

        {/* Left & Right Floating Hands (waves when greeting!) */}
        <circle cx="21" cy="61" r="3.4" fill="#0A4668" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
        <Motion.circle
          cx="59"
          cy={isGreeting ? 54 : 61}
          r="3.4"
          fill={isGreeting ? "url(#fb-orange)" : "#0A4668"}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1"
          animate={isGreeting ? { cy: [55, 49, 55] } : {}}
          transition={{ duration: 0.65, repeat: isGreeting ? 4 : 0, ease: "easeInOut" }}
        />
      </svg>
    </Motion.div>
  );
}
