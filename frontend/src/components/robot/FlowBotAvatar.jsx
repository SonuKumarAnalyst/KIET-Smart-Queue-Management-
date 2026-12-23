import { useEffect, useId, useRef, useState } from "react";
import { motion as Motion } from "framer-motion";

const SIZES = {
  sm: 40,
  md: 62,
  lg: 88,
};

/**
 * KIET FlowBot 4.0 — Glossy 3D-feel EVE/Companion-inspired SVG Robot Mascot.
 * Features unique scoped SVG gradients, holographic blooming LED eyes,
 * cursor-tracking pupils, natural blinking, 60fps audio-reactive lip-sync,
 * and an animated magnetic hover-ring core.
 */
export default function FlowBotAvatar({
  mood = "idle",
  size = "md",
  trackCursor = true,
  audioLevel = 0,
  className = "",
}) {
  const uid = useId().replace(/:/g, "");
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
      blinkTimer = setTimeout(() => setIsBlinking(false), 145);
    }, 3900);

    return () => {
      clearInterval(interval);
      clearTimeout(blinkTimer);
    };
  }, []);

  // Smooth cursor-tracking pupils (rAF-throttled)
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
        const maxOffset = 3.6;
        const scale = Math.min(1, dist / 220);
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
    ? "#FCD34D"
    : isListening || isSpeaking
      ? "#FF8A4C"
      : isHappy
        ? "#34D399"
        : "#38BDF8";

  const barMultipliers = [0.5, 0.85, 1.0, 0.85, 0.5];
  const barXs = [36, 40.5, 45, 49.5, 54];

  return (
    <Motion.div
      ref={wrapRef}
      animate={
        isListening
          ? { y: [0, -2.5, 0], rotate: -5 }
          : isSpeaking
            ? { y: [0, -2 - safeLevel * 3, 0], rotate: 0 }
            : isThinking
              ? { y: [0, -2, 0], rotate: [0, 2, -2, 0] }
              : isHappy || isGreeting
                ? { y: [0, -4.5, 0], rotate: 0 }
                : { y: [0, -3.5, 0], rotate: 0 }
      }
      transition={{
        duration: isSpeaking ? 0.26 : isThinking ? 1.5 : 3.0,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      style={{ width: px, height: px }}
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${className}`}
      aria-hidden="true"
    >
      {/* Audio-reactive speaking aura */}
      {isSpeaking && (
        <span
          className="absolute inset-0 rounded-full border-2 border-[#FF8A4C]/80 pointer-events-none transition-transform duration-75"
          style={{
            transform: `scale(${(1.06 + safeLevel * 0.34).toFixed(2)})`,
            opacity: 0.4 + safeLevel * 0.55,
            boxShadow: `0 0 ${14 + safeLevel * 18}px rgba(243,102,33,0.45)`,
          }}
        />
      )}

      {/* Listening sonar rings */}
      {isListening && (
        <>
          <Motion.span
            initial={{ scale: 0.85, opacity: 0.75 }}
            animate={{ scale: 1.48, opacity: 0 }}
            transition={{ duration: 1.25, repeat: Infinity, ease: "easeOut" }}
            className="absolute inset-0 rounded-full border-2 border-[#F36621]"
          />
          <Motion.span
            initial={{ scale: 0.9, opacity: 0.5 }}
            animate={{ scale: 1.72, opacity: 0 }}
            transition={{ duration: 1.25, repeat: Infinity, delay: 0.4, ease: "easeOut" }}
            className="absolute inset-0 rounded-full border border-sky-400"
          />
        </>
      )}

      <svg
        viewBox="0 0 90 92"
        width={px}
        height={px}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="drop-shadow-[0_8px_18px_rgba(2,50,77,0.38)]"
      >
        <defs>
          {/* Ceramic-pearl glossy dome gradient */}
          <linearGradient id={`dome-${uid}`} x1="18" y1="12" x2="72" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#E6EEF6" />
            <stop offset="100%" stopColor="#B8CADB" />
          </linearGradient>

          {/* Deep KIET Navy sculpted body */}
          <linearGradient id={`body-${uid}`} x1="25" y1="54" x2="65" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0E537A" />
            <stop offset="55%" stopColor="#02324D" />
            <stop offset="100%" stopColor="#011B2B" />
          </linearGradient>

          {/* Deep obsidian-sapphire glass visor */}
          <linearGradient id={`visor-${uid}`} x1="20" y1="24" x2="70" y2="54" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#041524" />
            <stop offset="55%" stopColor="#072238" />
            <stop offset="100%" stopColor="#03111D" />
          </linearGradient>

          {/* Diagonal visor specular glass reflection */}
          <linearGradient id={`sheen-${uid}`} x1="22" y1="22" x2="54" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
            <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          {/* KIET Orange glowing energy */}
          <linearGradient id={`orange-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFA06B" />
            <stop offset="55%" stopColor="#F36621" />
            <stop offset="100%" stopColor="#C9480D" />
          </linearGradient>

          {/* Soft neon eye glow */}
          <filter id={`glow-${uid}`} x="-35%" y="-35%" width="170%" height="170%">
            <feGaussianBlur stdDeviation="2.1" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Magnetic Levitation Ring Shadow */}
        <Motion.ellipse
          cx="45"
          cy="86"
          rx="18"
          ry="3.4"
          fill="rgba(56, 189, 248, 0.25)"
          animate={{ rx: [16, 20, 16], opacity: [0.3, 0.58, 0.3] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        />
        <ellipse cx="45" cy="86" rx="10" ry="1.8" fill="rgba(243, 102, 33, 0.45)" />

        {/* Sleek Dual-Tone Antenna & Holographic Beacon */}
        <path d="M45 17V9" stroke="#64748B" strokeWidth="2.8" strokeLinecap="round" />
        <Motion.circle
          cx="45"
          cy="7.5"
          r="4.5"
          fill={`url(#orange-${uid})`}
          filter={`url(#glow-${uid})`}
          animate={
            isThinking || isListening || isSpeaking
              ? { scale: [1, 1.32, 1], opacity: [0.85, 1, 0.85] }
              : { opacity: [0.82, 1, 0.82] }
          }
          transition={{ duration: isThinking ? 0.65 : 2.1, repeat: Infinity }}
          style={{ transformOrigin: "45px 7.5px" }}
        />

        {/* Sculpted Side Ear-Pods with Glowing Orange LEDs */}
        <rect x="9.5" y="31" width="7.5" height="17" rx="3.75" fill={`url(#body-${uid})`} stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
        <rect x="11.8" y="34.5" width="2.8" height="10" rx="1.4" fill={`url(#orange-${uid})`} />
        <rect x="73" y="31" width="7.5" height="17" rx="3.75" fill={`url(#body-${uid})`} stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
        <rect x="75.4" y="34.5" width="2.8" height="10" rx="1.4" fill={`url(#orange-${uid})`} />

        {/* Glossy Ceramic-Pearl Sculpted Head Dome */}
        <rect
          x="15.5"
          y="16.5"
          width="59"
          height="42"
          rx="21"
          fill={`url(#dome-${uid})`}
          stroke="#02324D"
          strokeOpacity="0.24"
          strokeWidth="1.5"
        />
        {/* Studio top specular rim highlight */}
        <path
          d="M27 21.5C33 19 57 19 63 21.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.88"
        />

        {/* Curved Obsidian-Sapphire Glass Visor */}
        <rect
          x="21.5"
          y="24.5"
          width="47"
          height="27.5"
          rx="13.5"
          fill={`url(#visor-${uid})`}
          stroke="rgba(56,189,248,0.42)"
          strokeWidth="1.3"
        />

        {/* Diagonal Glass Reflection Sheen */}
        <path
          d="M25 28C28 25.5 38 25 46 25.5L32 49C26 48 23 43 23 36C23 32 23.8 29.3 25 28Z"
          fill={`url(#sheen-${uid})`}
        />

        {/* Thinking Holographic Scan Beam */}
        {isThinking && (
          <Motion.rect
            x="24"
            y="27"
            width="12"
            height="22.5"
            rx="6"
            fill="rgba(243, 102, 33, 0.36)"
            animate={{ x: [24, 54, 24] }}
            transition={{ duration: 1.05, repeat: Infinity, ease: "easeInOut" }}
          />
        )}

        {/* Luminous Blooming LED Eyes */}
        <g
          transform={`translate(${eyeOffset.x.toFixed(2)}, ${eyeOffset.y.toFixed(2)})`}
          filter={`url(#glow-${uid})`}
        >
          {isHappy || isGreeting ? (
            <>
              <path
                d="M30.5 38C32.2 33.8 36.8 33.8 38.5 38"
                stroke={eyeColor}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <path
                d="M51.5 38C53.2 33.8 57.8 33.8 59.5 38"
                stroke={eyeColor}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Warm holographic cheek glow */}
              <circle cx="29" cy="42.5" r="2.1" fill="#F36621" opacity="0.45" />
              <circle cx="61" cy="42.5" r="2.1" fill="#F36621" opacity="0.45" />
            </>
          ) : isBlinking ? (
            <>
              <line x1="30.5" y1="37.5" x2="38.5" y2="37.5" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
              <line x1="51.5" y1="37.5" x2="59.5" y2="37.5" stroke={eyeColor} strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="34.5" cy="36.8" rx={isListening ? 4.7 : 4.2} ry={isListening ? 5.1 : 4.6} fill={eyeColor} />
              <ellipse cx="55.5" cy="36.8" rx={isListening ? 4.7 : 4.2} ry={isListening ? 5.1 : 4.6} fill={eyeColor} />
              {/* Dual studio specular catchlights */}
              <circle cx="36" cy="35" r="1.45" fill="#FFFFFF" />
              <circle cx="57" cy="35" r="1.45" fill="#FFFFFF" />
              <circle cx="33" cy="38.6" r="0.7" fill="#FFFFFF" opacity="0.7" />
              <circle cx="54" cy="38.6" r="0.7" fill="#FFFFFF" opacity="0.7" />
            </>
          )}
        </g>

        {/* Audio-Reactive 5-Bar LED Lip-Sync Equalizer OR Friendly Smile */}
        {isSpeaking ? (
          <g filter={`url(#glow-${uid})`}>
            {barXs.map((bx, i) => {
              const h = Math.max(2, (2 + safeLevel * 6.5) * barMultipliers[i]);
              return (
                <rect
                  key={bx}
                  x={bx - 1.3}
                  y={46 - h / 2}
                  width="2.6"
                  height={h}
                  rx="1.3"
                  fill="#FF8A4C"
                />
              );
            })}
          </g>
        ) : isEmpathetic ? (
          <path d="M40.5 46.2H49.5" stroke="#FCD34D" strokeWidth="2.2" strokeLinecap="round" />
        ) : (
          <path
            d="M39.5 45.2C41.8 47.8 48.2 47.8 50.5 45.2"
            stroke="rgba(255,255,255,0.78)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}

        {/* Sculpted Deep-Navy Torso + KIET Orange Energy Core */}
        <path
          d="M29 61.5C29 59.3 30.8 57.5 33 57.5H57C59.2 57.5 61 59.3 61 61.5V69.5C61 75.5 55.2 79.5 45 79.5C34.8 79.5 29 75.5 29 69.5V61.5Z"
          fill={`url(#body-${uid})`}
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
        {/* Chest collar highlight */}
        <path d="M35 60.5H55" stroke="rgba(255,255,255,0.24)" strokeWidth="1.5" strokeLinecap="round" />
        {/* Glowing KIET Orange Chest Reactor */}
        <rect
          x="39"
          y="64.5"
          width="12"
          height="5.5"
          rx="2.75"
          fill={`url(#orange-${uid})`}
          filter={`url(#glow-${uid})`}
        />

        {/* Expressive Floating Hover-Hands */}
        <circle cx="21.5" cy="67.5" r="4.2" fill={`url(#dome-${uid})`} stroke="#02324D" strokeOpacity="0.3" strokeWidth="1.2" />
        <Motion.circle
          cx="68.5"
          cy={isGreeting ? 58 : 67.5}
          r="4.2"
          fill={isGreeting ? `url(#orange-${uid})` : `url(#dome-${uid})`}
          stroke="#02324D"
          strokeOpacity="0.3"
          strokeWidth="1.2"
          animate={isGreeting ? { cy: [59, 52, 59] } : {}}
          transition={{ duration: 0.6, repeat: isGreeting ? 4 : 0, ease: "easeInOut" }}
        />
      </svg>
    </Motion.div>
  );
}
