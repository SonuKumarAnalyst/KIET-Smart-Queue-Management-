import api from "../services/api";

let activeAudioCtx = null;
let activeSource = null;
let activeRaf = null;
let activeCancelResolve = null;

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
 * Plays expressive Gemini 3.8 Flash-Lite TTS audio through Web Audio API AnalyserNode,
 * streaming real-time audio amplitude (0..1) to onLevel() for exact syllable lip-sync.
 * Falls back smoothly to browser SpeechSynthesis if Gemini TTS is unavailable.
 */
export async function speakWithFlowBotVoice({
  text,
  language = "en",
  voice = "Kore",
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

  // 1. Try real expressive Gemini 3.8 Flash-Lite TTS
  try {
    const res = await api.post(
      "/chatbot/speak",
      { text: cleaned, language, voice },
      { timeout: 14000 }
    );
    const data = res?.data;

    if (data?.usedGemini && data.audioBase64) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!activeAudioCtx || activeAudioCtx.state === "closed") {
          activeAudioCtx = new AudioCtx();
        }
        if (activeAudioCtx.state === "suspended") {
          await activeAudioCtx.resume();
        }

        const arrayBuf = base64ToArrayBuffer(data.audioBase64);
        const audioBuffer = await activeAudioCtx.decodeAudioData(arrayBuf.slice(0));

        const source = activeAudioCtx.createBufferSource();
        source.buffer = audioBuffer;

        const analyser = activeAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;

        source.connect(analyser);
        analyser.connect(activeAudioCtx.destination);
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
            resolve({ usedGemini: true });
          };

          activeCancelResolve = finish;
          source.onended = finish;

          onStart?.();
          source.start(0);

          const pump = () => {
            if (finished) return;
            analyser.getByteFrequencyData(freqData);
            let sum = 0;
            // Focus on human speech frequency bins
            const count = Math.min(36, freqData.length);
            for (let i = 1; i < count; i += 1) {
              sum += freqData[i];
            }
            const avg = sum / (count * 255);
            const normalized = Math.min(1, Math.max(0, avg * 2.6));
            onLevel?.(normalized);
            activeRaf = requestAnimationFrame(pump);
          };
          activeRaf = requestAnimationFrame(pump);
        });
      }
    }
  } catch {
    // Seamless fallback to browser speechSynthesis
  }

  // 2. Fallback: Browser SpeechSynthesis with gentle rhythmic mouth pulse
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
        utter.lang = language === "hi" ? "hi-IN" : "en-IN";
        utter.rate = 1.02;
        utter.pitch = 1.03;
        utter.onstart = () => {
          onStart?.();
          const t0 = performance.now();
          const tick = () => {
            if (finished) return;
            const t = (performance.now() - t0) / 1000;
            const wave = Math.abs(Math.sin(t * 14) * 0.55 + Math.sin(t * 7.3) * 0.35);
            onLevel?.(Math.min(1, Math.max(0.12, wave)));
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
