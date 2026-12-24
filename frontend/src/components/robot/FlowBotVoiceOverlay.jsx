import { useEffect, useState, useRef, useCallback } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import {
  Mic,
  MicOff,
  X,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Radio,
  Square,
  CheckCircle2,
  Zap,
} from "lucide-react";
import FlowBotAvatar from "./FlowBotAvatar";
import { EASE_STANDARD } from "../../lib/motion";
import {
  speakWithFlowBotVoice,
  stopFlowBotSpeech,
  playFlowBotChime,
} from "../../lib/flowbotAudio";

const PROCESS_STAGES = [
  "Understood your command",
  "Planning & routing campus action",
  "Executing & syncing CampusFlow",
  "Done!",
];

const VOICE_SUGGESTIONS = [
  "Which office is least crowded right now?",
  "I need a bonafide certificate",
  "Verify CF-2026-900001",
  "Open live TV display",
  "What is the status of my support request?",
];

const VOICE_PROFILES = [
  { id: "Kore", label: "Kore · Warm" },
  { id: "Puck", label: "Puck · Bright" },
  { id: "Aoede", label: "Aoede · Calm" },
  { id: "Charon", label: "Charon · Deep" },
];

function getSpeechCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function getStoredFirstName() {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    return u?.fullName ? u.fullName.split(" ")[0] : "";
  } catch {
    return "";
  }
}

/**
 * KIET FlowBot 3.0 — Living Hands-Free Voice Companion Overlay
 * Features expressive Gemini 3.8 Flash-Lite TTS, Web Audio real-time lip-sync,
 * continuous hands-free conversation loop, and instant barge-in interruption.
 */
export default function FlowBotVoiceOverlay({
  active,
  onClose,
  onCommand,
  voiceEnabled = true,
  onToggleVoice,
  language = "en",
  onToggleLanguage,
}) {
  const firstName = getStoredFirstName();
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [handsFree, setHandsFree] = useState(true);
  const [voiceMode, setVoiceMode] = useState("instant"); // "instant" (0ms neural) | "hd" (Gemini 3.8 inline)
  const [selectedVoice, setSelectedVoice] = useState("Kore");
  const [usedGeminiVoice, setUsedGeminiVoice] = useState(false);
  const [processStage, setProcessStage] = useState(-1);
  const [transcript, setTranscript] = useState("");
  const [actionSteps, setActionSteps] = useState([]);
  const [reply, setReply] = useState(
    firstName
      ? `Hey ${firstName}! I'm KIET FlowBot, your live campus companion. Talk to me naturally—I can check queues, open the Campus Map, verify QR slips, or draft requests for you.`
      : "Hi! I'm KIET FlowBot, your live campus companion. Talk to me naturally—I can check queues, open the Campus Map, verify QR slips, or draft requests for you."
  );
  const [manualText, setManualText] = useState("");

  const recognitionRef = useRef(null);
  const handsFreeRef = useRef(handsFree);
  const activeRef = useRef(active);
  const startMicRef = useRef(null);
  const speechSupported = Boolean(getSpeechCtor());

  useEffect(() => {
    handsFreeRef.current = handsFree;
  }, [handsFree]);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const stopMic = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const stopAll = useCallback(() => {
    stopMic();
    stopFlowBotSpeech();
    setSpeaking(false);
    setAudioLevel(0);
  }, [stopMic]);

  const speakReply = useCallback(
    async (text, shouldAutoListenAfter = true, inlineAudioBase64 = "") => {
      if (!voiceEnabled || !text) {
        if (shouldAutoListenAfter && handsFreeRef.current && activeRef.current && speechSupported) {
          window.setTimeout(() => startMicRef.current?.(), 350);
        }
        return;
      }

      const res = await speakWithFlowBotVoice({
        text,
        language,
        voice: selectedVoice,
        mode: voiceMode,
        inlineAudioBase64,
        onStart: () => setSpeaking(true),
        onLevel: (lvl) => setAudioLevel(lvl),
        onEnd: () => {
          setSpeaking(false);
          setAudioLevel(0);
        },
      });
      setUsedGeminiVoice(Boolean(res?.usedGemini));

      // Continuous Live Companion loop: automatically listen for the next turn!
      if (
        shouldAutoListenAfter &&
        handsFreeRef.current &&
        activeRef.current &&
        speechSupported
      ) {
        window.setTimeout(() => {
          if (activeRef.current && handsFreeRef.current) {
            startMicRef.current?.();
          }
        }, 380);
      }
    },
    [voiceEnabled, language, selectedVoice, voiceMode, speechSupported]
  );

  const executePhrase = useCallback(
    async (phrase) => {
      const cleaned = String(phrase || "").trim();
      if (!cleaned || processing) return;

      // Barge-in / Stop command
      if (/^(stop|quiet|be quiet|shut up|pause|chup)$/i.test(cleaned)) {
        stopAll();
        setProcessStage(-1);
        setReply("Okay, paused! Tap the mic whenever you want to continue.");
        return;
      }

      stopAll();
      playFlowBotChime("ack");
      setTranscript(cleaned);
      setActionSteps([]);
      setProcessing(true);
      setProcessStage(0);

      // Smooth animated process flow progression while backend runs
      const t1 = window.setTimeout(() => setProcessStage(1), 220);
      const t2 = window.setTimeout(() => setProcessStage(2), 900);

      try {
        const result = await onCommand?.(cleaned, {
          includeAudio: voiceMode === "hd",
          voice: selectedVoice,
        });
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        setProcessStage(3);
        playFlowBotChime("success");

        if (Array.isArray(result?.steps) && result.steps.length > 0) {
          setActionSteps(result.steps);
        }
        if (result?.closeOverlay) {
          onClose?.();
          if (result.reply) {
            speakReply(result.reply, false, result.audioBase64 || "");
          }
          return;
        }
        const replyText =
          result?.reply ||
          "Done! Let me know what you'd like to do next on KIET CampusFlow.";
        setReply(replyText);
        setProcessing(false);
        await speakReply(replyText, true, result?.audioBase64 || "");
      } catch {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        setProcessStage(-1);
        const errText =
          "I couldn't reach the assistant right now, but you can still ask me to open Campus Map, Live Display, or a Guided Tour!";
        setReply(errText);
        setProcessing(false);
        await speakReply(errText, false);
      } finally {
        setProcessing(false);
      }
    },
    [onCommand, onClose, processing, selectedVoice, speakReply, stopAll, voiceMode]
  );

  const startMic = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor || processing) return;
    // Instant barge-in: stop FlowBot voice before opening mic
    stopAll();
    try {
      const rec = new Ctor();
      rec.lang = language === "hi" ? "hi-IN" : "en-IN";
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => setListening(true);
      rec.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      rec.onerror = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      rec.onresult = (event) => {
        let interim = "";
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i]?.[0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interim += chunk;
          }
        }
        if (interim) setTranscript(interim.trim());
        if (finalText.trim()) {
          executePhrase(finalText.trim());
        }
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
    }
  }, [executePhrase, language, processing, stopAll]);

  useEffect(() => {
    startMicRef.current = startMic;
  }, [startMic]);

  // Escape key & cleanup
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        stopAll();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stopAll();
    };
  }, [active, onClose, stopAll]);

  const mood = speaking
    ? "speaking"
    : listening
      ? "listening"
      : processing
        ? "thinking"
        : "happy";

  return (
    <AnimatePresence>
      {active && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-[#011827]/78 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="KIET FlowBot Live Voice Companion"
        >
          <Motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.24, ease: EASE_STANDARD }}
            className="w-full max-w-lg rounded-3xl cf-glass-strong border border-white/15 p-5 sm:p-7 shadow-[0_24px_70px_rgba(0,0,0,0.48)] relative overflow-hidden"
          >
            {/* TOP CONTROLS */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#02324D] text-white text-xs font-semibold">
                <Sparkles size={13} className="text-[#F36621]" aria-hidden="true" />
                KIET FlowBot · Live Companion
                {usedGeminiVoice && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#F36621]/25 text-[#FF9E6B] font-bold">
                    HD Voice
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setVoiceMode((m) => (m === "instant" ? "hd" : "instant"))}
                  title={
                    voiceMode === "instant"
                      ? "Instant Voice (0ms latency). Click to switch to HD Gemini Studio Voice."
                      : "HD Gemini 3.8 Voice (inline). Click to switch to Instant 0ms Voice."
                  }
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    voiceMode === "instant"
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35"
                      : "bg-[#F36621]/15 text-[#F36621] border border-[#F36621]/40"
                  }`}
                >
                  <Zap size={11} />
                  {voiceMode === "instant" ? "Instant" : "HD Voice"}
                </button>
                {voiceMode === "hd" && (
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                    aria-label="Select FlowBot AI voice"
                    className="text-[11px] font-semibold px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-primary)] cursor-pointer"
                  >
                    {VOICE_PROFILES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                )}
                {onToggleLanguage && (
                  <button
                    type="button"
                    onClick={onToggleLanguage}
                    title="Switch between English and Hindi/Hinglish"
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-[#02324D] text-white hover:bg-[#0A4668] transition-colors cursor-pointer"
                  >
                    {language === "hi" ? "हिंदी" : "EN"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onToggleVoice}
                  aria-label={voiceEnabled ? "Mute voice replies" : "Enable voice replies"}
                  className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                  {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopAll();
                    onClose?.();
                  }}
                  aria-label="Close Live Voice Companion"
                  className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* LIVING LIP-SYNC FLOWBOT CENTERPIECE (TAP FOR INSTANT BARGE-IN) */}
            <div className="flex flex-col items-center text-center py-2">
              <button
                type="button"
                onClick={speaking ? startMic : listening ? stopMic : startMic}
                title={speaking ? "Tap to interrupt FlowBot and speak" : "Tap to speak"}
                className="relative flex items-center justify-center w-36 h-36 cursor-pointer group focus:outline-none"
              >
                {(listening || speaking) && (
                  <>
                    <Motion.span
                      className="absolute inset-0 rounded-full border-2 border-[#F36621]/55"
                      animate={{
                        scale: speaking ? 1 + audioLevel * 0.35 : [1, 1.32],
                        opacity: speaking ? 0.4 + audioLevel * 0.5 : [0.7, 0],
                      }}
                      transition={
                        speaking
                          ? { duration: 0.08 }
                          : { duration: 1.4, repeat: Infinity, ease: "easeOut" }
                      }
                    />
                    <Motion.span
                      className="absolute inset-2 rounded-full border-2 border-sky-400/45"
                      animate={{ scale: [1, 1.24], opacity: [0.65, 0] }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: "easeOut",
                        delay: 0.45,
                      }}
                    />
                  </>
                )}
                <div className="w-28 h-28 rounded-full bg-[#02324D] ring-2 ring-[#F36621]/45 group-hover:ring-[#F36621] flex items-center justify-center shadow-[0_14px_34px_rgba(2,50,77,0.42)] transition-all">
                  <FlowBotAvatar
                    mood={mood}
                    size="lg"
                    trackCursor={true}
                    audioLevel={audioLevel}
                  />
                </div>
              </button>

              {/* REAL-TIME 9-BAR AUDIO VISUALIZER */}
              <div className="flex items-center justify-center gap-1 h-6 mt-1" aria-hidden="true">
                {[0.4, 0.7, 0.9, 1.0, 0.85, 1.0, 0.9, 0.7, 0.4].map((w, i) => {
                  const barH = speaking
                    ? Math.max(4, Math.round((4 + audioLevel * 20) * w))
                    : listening
                      ? 8 + ((i % 3) * 4)
                      : 4;
                  return (
                    <span
                      key={i}
                      style={{ height: `${barH}px` }}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        speaking
                          ? "bg-[#F36621]"
                          : listening
                            ? "bg-sky-400 animate-pulse"
                            : "bg-[var(--border-strong)]"
                      }`}
                    />
                  );
                })}
              </div>

              <p className="mt-1.5 text-xs font-bold uppercase tracking-widest text-[#F36621]">
                {speaking
                  ? "Speaking (Tap FlowBot to interrupt)"
                  : listening
                    ? "Listening… Speak naturally"
                    : processing
                      ? "Thinking & executing…"
                      : "Ready · Tap the mic or choose a command"}
              </p>

              {transcript && (
                <p className="mt-1.5 text-xs italic text-[var(--text-secondary)]">
                  &ldquo;{transcript}&rdquo;
                </p>
              )}

              {/* LIVE 4-STAGE PROCESS FLOW STEPPER */}
              {processing && processStage >= 0 && (
                <div className="mt-2.5 w-full rounded-xl border border-[#F36621]/30 bg-[#02324D]/8 dark:bg-white/6 px-3.5 py-2.5 text-left space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#F36621]">
                    <span>Live Process Flow</span>
                    <span>Step {Math.min(processStage + 1, 4)} / 4</span>
                  </div>
                  <div className="space-y-1">
                    {PROCESS_STAGES.slice(0, 3).map((label, idx) => {
                      const done = idx < processStage;
                      const current = idx === processStage;
                      return (
                        <div
                          key={label}
                          className={`flex items-center gap-2 text-[11px] transition-opacity ${
                            done
                              ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                              : current
                                ? "text-[var(--text-primary)] font-semibold"
                                : "text-[var(--text-tertiary)] opacity-60"
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              done
                                ? "bg-emerald-500"
                                : current
                                  ? "bg-[#F36621] animate-ping"
                                  : "bg-[var(--border-strong)]"
                            }`}
                          />
                          <span>{label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-2.5 w-full rounded-2xl bg-[var(--surface-card)] border border-[var(--border-color)] px-4 py-3 text-sm text-[var(--text-primary)] leading-relaxed">
                {reply}
              </div>

              {actionSteps.length > 0 && (
                <div className="mt-2.5 w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-left space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-300 flex items-center gap-1">
                    <Zap size={11} /> Executed Hands-Free
                  </p>
                  {actionSteps.map((step, i) => (
                    <p
                      key={i}
                      className="text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5"
                    >
                      <CheckCircle2 size={12} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* PRIMARY CONTROLS: MIC + BARGE-IN + HANDS-FREE TOGGLE */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4">
              {speechSupported ? (
                <>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={listening ? stopMic : startMic}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white shadow-lg transition-all cursor-pointer disabled:opacity-50 ${
                      listening
                        ? "bg-red-600 hover:bg-red-700"
                        : "bg-[#F36621] hover:bg-[#DC5414]"
                    }`}
                  >
                    {listening ? <MicOff size={17} /> : <Mic size={17} />}
                    {listening
                      ? "Stop Listening"
                      : speaking
                        ? "Interrupt & Speak"
                        : "Tap to Speak"}
                  </button>

                  {speaking && (
                    <button
                      type="button"
                      onClick={stopAll}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-red-500 hover:text-red-500 transition-colors cursor-pointer"
                    >
                      <Square size={12} /> Stop
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setHandsFree((h) => !h)}
                    title="Auto-listen after FlowBot finishes speaking"
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      handsFree
                        ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300"
                        : "bg-[var(--surface-card)] border-[var(--border-color)] text-[var(--text-secondary)]"
                    }`}
                  >
                    <Radio size={13} className={handsFree ? "animate-pulse" : ""} />
                    Hands-Free {handsFree ? "ON" : "OFF"}
                  </button>
                </>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">
                  Browser microphone API unavailable — type or tap any voice command below:
                </p>
              )}
            </div>

            {/* QUICK COMMAND CHIPS */}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {VOICE_SUGGESTIONS.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  disabled={processing}
                  onClick={() => executePhrase(phrase)}
                  className="text-xs px-3 py-1.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[#F36621] hover:text-[#F36621] transition-colors cursor-pointer disabled:opacity-50"
                >
                  &ldquo;{phrase}&rdquo;
                </button>
              ))}
            </div>

            {/* FALLBACK COMMAND INPUT */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!manualText.trim()) return;
                const cmd = manualText.trim();
                setManualText("");
                executePhrase(cmd);
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Ask anything or say 'Verify CF-2026-900001'…"
                aria-label="Type a Voice Companion command"
                className="cf-input text-sm min-h-10 py-2"
              />
              <button
                type="submit"
                disabled={processing || !manualText.trim()}
                aria-label="Run command"
                className="px-3.5 rounded-[10px] bg-[#02324D] text-white hover:bg-[#0A4668] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
              >
                <Send size={15} />
              </button>
            </form>
          </Motion.div>
        </Motion.div>
      )}
    </AnimatePresence>
  );
}
