import { useEffect, useState, useRef, useCallback } from "react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { Mic, MicOff, X, Send, Sparkles, Volume2, VolumeX } from "lucide-react";
import FlowBotAvatar from "./FlowBotAvatar";
import { EASE_STANDARD } from "../../lib/motion";

const VOICE_SUGGESTIONS = [
  "Walk me through this page",
  "Start auto showcase",
  "I need a bonafide certificate",
  "Open campus services",
  "What is the status of my support request?",
];

function getSpeechCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * KIET FlowBot — Full Voice Co-Pilot Overlay
 * Hands-free voice & command experience with animated soundwave rings.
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
  const [listening, setListening] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [reply, setReply] = useState(
    "I'm listening! Ask me to navigate anywhere, fill a campus service request for you, or start a live walkthrough."
  );
  const [manualText, setManualText] = useState("");
  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechCtor());

  const stopMic = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const speakReply = useCallback(
    (text) => {
      if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const cleaned = String(text || "")
          .replace(/\*\*/g, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 380);
        if (!cleaned) return;
        const u = new SpeechSynthesisUtterance(cleaned);
        u.lang = language === "hi" ? "hi-IN" : "en-IN";
        u.rate = 1.02;
        u.pitch = 1.02;
        window.speechSynthesis.speak(u);
      } catch {
        // Ignore browser speech errors
      }
    },
    [voiceEnabled, language]
  );

  const executePhrase = useCallback(
    async (phrase) => {
      const cleaned = String(phrase || "").trim();
      if (!cleaned || processing) return;
      stopMic();
      setTranscript(cleaned);
      setProcessing(true);
      try {
        const result = await onCommand?.(cleaned);
        if (result?.closeOverlay) {
          if (result.reply) speakReply(result.reply);
          onClose?.();
          return;
        }
        const replyText =
          result?.reply ||
          "Done! Let me know what you'd like to do next on KIET CampusFlow.";
        setReply(replyText);
        speakReply(replyText);
      } catch {
        const errText =
          "I couldn't reach the assistant right now, but you can still ask me to navigate or start a guided tour!";
        setReply(errText);
        speakReply(errText);
      } finally {
        setProcessing(false);
      }
    },
    [onCommand, onClose, processing, speakReply, stopMic]
  );

  const startMic = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor || processing) return;
    stopMic();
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
  }, [executePhrase, language, processing, stopMic]);

  // Escape key & cleanup
  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        stopMic();
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      stopMic();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [active, onClose, stopMic]);

  const mood = listening ? "listening" : processing ? "thinking" : "happy";

  return (
    <AnimatePresence>
      {active && (
        <Motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[125] flex items-center justify-center p-4 bg-[#011827]/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="KIET FlowBot Voice Co-Pilot"
        >
          <Motion.div
            initial={{ opacity: 0, scale: 0.94, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.24, ease: EASE_STANDARD }}
            className="w-full max-w-lg rounded-3xl cf-glass-strong border border-white/15 p-6 sm:p-7 shadow-[0_24px_70px_rgba(0,0,0,0.45)] relative overflow-hidden"
          >
            {/* TOP CONTROLS */}
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#02324D] text-white text-xs font-semibold">
                <Sparkles size={13} className="text-[#F36621]" aria-hidden="true" />
                KIET FlowBot · Voice Co-Pilot
              </div>
              <div className="flex items-center gap-1">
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
                  className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                  {voiceEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopMic();
                    onClose?.();
                  }}
                  aria-label="Close Voice Co-Pilot"
                  className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* LARGE ANIMATED FLOWBOT CENTERPIECE */}
            <div className="flex flex-col items-center text-center py-3">
              <div className="relative flex items-center justify-center w-36 h-36">
                {listening && (
                  <>
                    <Motion.span
                      className="absolute inset-0 rounded-full border-2 border-[#F36621]/50"
                      animate={{ scale: [1, 1.32], opacity: [0.7, 0] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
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
                <div className="w-28 h-28 rounded-full bg-[#02324D] ring-2 ring-[#F36621]/40 flex items-center justify-center shadow-[0_14px_34px_rgba(2,50,77,0.38)]">
                  <FlowBotAvatar mood={mood} size="lg" trackCursor={true} />
                </div>
              </div>

              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[#F36621]">
                {listening
                  ? "Listening… Speak naturally"
                  : processing
                    ? "Thinking & executing…"
                    : "Tap the mic or choose a command"}
              </p>

              {transcript && (
                <p className="mt-2 text-xs italic text-[var(--text-secondary)]">
                  &ldquo;{transcript}&rdquo;
                </p>
              )}

              <div className="mt-3 w-full rounded-2xl bg-[var(--surface-card)] border border-[var(--border-color)] px-4 py-3 text-sm text-[var(--text-primary)] leading-relaxed">
                {reply}
              </div>
            </div>

            {/* PRIMARY MIC BUTTON */}
            <div className="flex items-center justify-center mt-4">
              {speechSupported ? (
                <button
                  type="button"
                  disabled={processing}
                  onClick={listening ? stopMic : startMic}
                  className={`inline-flex items-center gap-2.5 px-6 py-3 rounded-full text-sm font-bold text-white shadow-lg transition-all cursor-pointer disabled:opacity-50 ${
                    listening
                      ? "bg-red-600 hover:bg-red-700"
                      : "bg-[#F36621] hover:bg-[#DC5414]"
                  }`}
                >
                  {listening ? <MicOff size={18} /> : <Mic size={18} />}
                  {listening ? "Stop Listening" : "Tap to Speak"}
                </button>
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
                placeholder="Or type a command (e.g., 'I need a bonafide certificate')…"
                aria-label="Type a Voice Co-Pilot command"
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
