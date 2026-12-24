import api from "../services/api";

let activeAudioCtx = null;
let activeSource = null;
let activeRaf = null;
let activeCancelResolve = null;

function ensureAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!activeAudioCtx || activeAudioCtx.state === "closed") {
    activeAudioCtx = new AudioCtx();
  }
  if (activeAudioCtx.state === "suspended") {
    activeAudioCtx.resume().catch(() => {});
  }
  return activeAudioCtx;
}

/**
 * Plays a crisp, ultra-subtle futuristic 2-note UI chime (0ms latency, zero assets)
 * so FlowBot gives instant tactile audio feedback when listening or completing actions.
 */
export function playFlowBotChime(kind = "ack") {
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = kind === "success" ? [587.33, 880] : [523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.16);
    });
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

/**
 * Immediately stops any active Gemini TTS or browser speech playback (instant Barge-In).
 */
export function stopFlowBotSpeech() {
  if (activeRaf) {
    cancelAnimationFrame(activeRaf);
    activeRaf = null;
  }
  if (activeSource) {
    try {
      activeSource.stop();
      activeSource.disconnect();
    } catch {
      // Ignore already-stopped source
    }
    activeSource = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speechSynthesis errors
    }
  }
  if (activeCancelResolve) {
    const r = activeCancelResolve;
    activeCancelResolve = null;
    r();
  }
}

function base64ToArrayBuffer(b64) {
  const binary = window.atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Picks the most natural Neural/Online voice available in Edge/Chrome/Safari (0ms delay).
 */
function pickBestNeuralVoice(language = "en") {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;

  const isHi = language === "hi";
  const preferredPatterns = isHi
    ? [/Swara.*Natural/i, /Madhur.*Natural/i, /Google.*Hindi/i, /hi-IN/i]
    : [
        /Neerja.*Natural/i,
        /Aria.*Natural/i,
        /Jenny.*Natural/i,
        /Google UK English Female/i,
        /Google US English/i,
        /en-IN/i,
        /en-US/i,
      ];

  for (const pattern of preferredPatterns) {
    const match = voices.find(
      (v) => pattern.test(v.name) || pattern.test(v.lang)
    );
    if (match) return match;
  }
  return voices[0] || null;
}

async function playWavWithLipSync(audioBase64, { onStart, onLevel, onEnd }) {
  const ctx = ensureAudioContext();
  if (!ctx) return false;

  const arrayBuf = base64ToArrayBuffer(audioBase64);
  const audioBuffer = await ctx.decodeAudioData(arrayBuf.slice(0));

  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;

  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.65;

  source.connect(analyser);
  analyser.connect(ctx.destination);
  activeSource = source;

  const freqData = new Uint8Array(analyser.frequencyBinCount);

  return await new Promise((resolve) => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (activeRaf) {
        cancelAnimationFrame(activeRaf);
        activeRaf = null;
      }
      activeSource = null;
      activeCancelResolve = null;
      onLevel?.(0);
      onEnd?.();
      resolve(true);
    };

    activeCancelResolve = finish;
    source.onended = finish;

    onStart?.();
    source.start(0);

    const pump = () => {
      if (finished) return;
      analyser.getByteFrequencyData(freqData);
      let sum = 0;
      const count = Math.min(36, freqData.length);
      for (let i = 1; i < count; i += 1) {
        sum += freqData[i];
      }
      const avg = sum / (count * 255);
      onLevel?.(Math.min(1, Math.max(0, avg * 2.6)));
      activeRaf = requestAnimationFrame(pump);
    };
    activeRaf = requestAnimationFrame(pump);
  });
}

/**
 * Dual-Mode FlowBot Voice Engine:
 * - mode="instant" (default): 0ms start using best Neural browser voice + smooth 60fps lip-sync.
 * - mode="hd": Uses inline Gemini 3.8 Flash-Lite TTS WAV (zero extra round-trip when provided)
 *   or fetches /api/chatbot/speak, with automatic Neural fallback.
 */
export async function speakWithFlowBotVoice({
  text,
  language = "en",
  voice = "Kore",
  mode = "instant",
  inlineAudioBase64 = "",
  onLevel,
  onStart,
  onEnd,
}) {
  stopFlowBotSpeech();

  const cleaned = String(text || "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 420);

  if (!cleaned) {
    onEnd?.();
    return { usedGemini: false };
  }

  // 1. If inline Gemini HD WAV was already returned with the agent response, play immediately!
  if (inlineAudioBase64) {
    try {
      const ok = await playWavWithLipSync(inlineAudioBase64, { onStart, onLevel, onEnd });
      if (ok) return { usedGemini: true };
    } catch {
      // Fall through to instant neural voice
    }
  }

  // 2. If user explicitly chose HD Studio mode and no inline audio came back, fetch /speak
  if (mode === "hd") {
    try {
      const res = await api.post(
        "/chatbot/speak",
        { text: cleaned, language, voice },
        { timeout: 12000 }
      );
      if (res?.data?.usedGemini && res.data.audioBase64) {
        const ok = await playWavWithLipSync(res.data.audioBase64, {
          onStart,
          onLevel,
          onEnd,
        });
        if (ok) return { usedGemini: true };
      }
    } catch {
      // Seamless fallback to instant neural voice
    }
  }

  // 3. Zero-Delay Instant Neural Voice with smooth 60fps syllable lip-sync
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    return await new Promise((resolve) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (activeRaf) {
          cancelAnimationFrame(activeRaf);
          activeRaf = null;
        }
        activeCancelResolve = null;
        onLevel?.(0);
        onEnd?.();
        resolve({ usedGemini: false });
      };

      activeCancelResolve = finish;

      try {
        const utter = new SpeechSynthesisUtterance(cleaned);
        const bestVoice = pickBestNeuralVoice(language);
        if (bestVoice) utter.voice = bestVoice;
        utter.lang = language === "hi" ? "hi-IN" : "en-IN";
        utter.rate = 1.04;
        utter.pitch = 1.02;

        utter.onstart = () => {
          onStart?.();
          const t0 = performance.now();
          const tick = () => {
            if (finished) return;
            const t = (performance.now() - t0) / 1000;
            const wave = Math.abs(
              Math.sin(t * 15) * 0.52 + Math.sin(t * 7.8) * 0.34 + Math.cos(t * 3.1) * 0.14
            );
            onLevel?.(Math.min(1, Math.max(0.14, wave)));
            activeRaf = requestAnimationFrame(tick);
          };
          activeRaf = requestAnimationFrame(tick);
        };
        utter.onend = finish;
        utter.onerror = finish;
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    });
  }

  onEnd?.();
  return { usedGemini: false };
}
