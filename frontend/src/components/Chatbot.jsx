import { Component, useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  X,
  Send,
  User,
  RefreshCcw,
  ArrowUpRight,
  BookOpen,
  HeartHandshake,
  Sparkles,
  AlertTriangle,
  Compass,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  EyeOff,
  ScanSearch,
  PlayCircle,
  AudioLines,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import api from "../services/api";
import { setTheme } from "../lib/theme";
import { getRoutingRecommendation } from "../services/support";
import { EASE_STANDARD, messageEntrance } from "../lib/motion";
import FlowBotAvatar from "./robot/FlowBotAvatar";
import FlowBotTourOverlay from "./robot/FlowBotTourOverlay";
import FlowBotVoiceOverlay from "./robot/FlowBotVoiceOverlay";
import FlowBotXRayOverlay from "./robot/FlowBotXRayOverlay";
import { useFlowBotReactions } from "./robot/useFlowBotReactions";
import {
  FLOWBOT_TOURS,
  resolveTourKey,
  getContextualGreeting,
} from "../lib/flowbotTours";
import {
  detectFlowBotIntent,
  buildDraftSubject,
} from "../lib/flowbotIntents";
import {
  speakWithFlowBotVoice,
  stopFlowBotSpeech,
} from "../lib/flowbotAudio";

const TIPS_MUTED_KEY = "flowbot_tips_muted";

function getUserFirstName() {
  try {
    const u = JSON.parse(localStorage.getItem("user") || "{}");
    return u?.fullName ? u.fullName.split(" ")[0] : "";
  } catch {
    return "";
  }
}

function createInitialMessage() {
  const name = getUserFirstName();
  return {
    text: `${name ? `Hey **${name}**!` : "Hi!"} I'm **KIET FlowBot**, your live AI campus companion. Talk to me in **Live Voice Mode**, ask *"Which office is least crowded?"*, say *"I need a bonafide certificate"*, or verify any slip like *"Verify CF-2026-900001"*!`,
    sender: "bot",
    options: [
      { label: "Quietest Office (Campus Map)", value: "Which office is least crowded right now?" },
      { label: "I need a Bonafide Certificate", value: "I need a bonafide certificate" },
      { label: "My Requests", value: "what is the status of my support request" },
      { label: "Open Live TV Board", value: "Open live TV display" },
    ],
    sources: [],
    actions: [],
    escalated: false,
  };
}

const INITIAL_MESSAGE = createInitialMessage();

function getSessionFingerprint() {
  try {
    const token = localStorage.getItem("token");
    if (token) return `jwt:${token.slice(-16)}`;
    const guest = localStorage.getItem("guestToken");
    if (guest) return `guest:${guest.slice(-16)}`;
  } catch {
    // Storage may be unavailable in restricted contexts
  }
  return "anon";
}

function getInitialTipsMuted() {
  try {
    return localStorage.getItem(TIPS_MUTED_KEY) === "1";
  } catch {
    return false;
  }
}

function getSpeechRecognitionCtor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function normalizeSources(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        return { type: "source", label: item.trim() };
      }
      if (item && typeof item === "object") {
        const label =
          typeof item.label === "string" && item.label.trim()
            ? item.label.trim()
            : typeof item.name === "string" && item.name.trim()
              ? item.name.trim()
              : "";
        if (label) {
          return {
            type: typeof item.type === "string" ? item.type : "source",
            label,
          };
        }
      }
      return null;
    })
    .filter(Boolean);
}

function normalizeActions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const label = typeof item.label === "string" ? item.label.trim() : "";
      if (!label) return null;
      return {
        label,
        route:
          typeof item.route === "string" && item.route.startsWith("/")
            ? item.route
            : "/student",
        tab: typeof item.tab === "string" ? item.tab : null,
      };
    })
    .filter(Boolean);
}

function normalizeOptions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (typeof item === "string" && item.trim()) {
        return { label: item.trim(), value: item.trim() };
      }
      if (item && typeof item === "object") {
        const label = typeof item.label === "string" ? item.label.trim() : "";
        const value =
          typeof item.value === "string" && item.value.trim()
            ? item.value.trim()
            : label;
        if (label && value) return { label, value };
      }
      return null;
    })
    .filter(Boolean);
}

/**
 * Safely renders simple **bold** inline segments without innerHTML.
 */
function renderFormattedText(text) {
  const safeText = typeof text === "string" ? text : String(text ?? "");
  const parts = safeText.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

class ChatbotErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("KIET FlowBot render error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="chatbot-launcher fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[90]">
          <div
            role="alert"
            className="w-[320px] rounded-2xl border border-[var(--border-color)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-lg)] space-y-3"
          >
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
              <AlertTriangle size={18} aria-hidden="true" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                KIET FlowBot ran into a display error
              </p>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Reset FlowBot to continue. Your CampusFlow page is unaffected.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#02324D] text-white hover:bg-[#0A4668] transition-colors cursor-pointer"
            >
              <RefreshCcw size={13} aria-hidden="true" />
              Reset FlowBot
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ChatbotInner = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([INITIAL_MESSAGE]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Interactive Modes
  const [tourActive, setTourActive] = useState(false);
  const [tourAutoPlay, setTourAutoPlay] = useState(false);
  const [voiceOverlayActive, setVoiceOverlayActive] = useState(false);
  const [xrayActive, setXrayActive] = useState(false);

  // Audio, Language & Agent Preferences
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [autoExecute, setAutoExecute] = useState(true);
  const [language, setLanguage] = useState("en");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [tipsMuted, setTipsMuted] = useState(getInitialTipsMuted);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [dismissedPath, setDismissedPath] = useState("");
  const draggedRef = useRef(false);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const sessionFingerprintRef = useRef(getSessionFingerprint());

  const tourKey = resolveTourKey(location.pathname || "/");
  const tourSteps = FLOWBOT_TOURS[tourKey] || FLOWBOT_TOURS.public;
  const greeting = getContextualGreeting(location.pathname || "/");
  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const anyOverlayOpen = tourActive || voiceOverlayActive || xrayActive;

  // Navigation helper shared across Actions, Voice Co-Pilot, and Live Socket Reactions
  const navigateToTab = useCallback(
    (route, tab, customEventName = "campusflow-navigate") => {
      const targetRoute = route || location.pathname || "/student";
      if (location.pathname !== targetRoute) {
        navigate(targetRoute, tab ? { state: { tab } } : undefined);
      }
      if (tab) {
        window.dispatchEvent(new CustomEvent(customEventName, { detail: { tab } }));
        window.setTimeout(() => {
          window.dispatchEvent(new CustomEvent(customEventName, { detail: { tab } }));
        }, 120);
      }
    },
    [language, location.pathname, navigate]
  );

  // Feature 2: Real-Time Socket.IO Live Reactions
  const { reaction, dismissReaction } = useFlowBotReactions({
    enabled: !anyOverlayOpen,
    onNavigate: (route, tab) => {
      dismissReaction();
      navigateToTab(route, tab);
    },
  });

  const speakInChat = useCallback(
    (text, inlineAudioBase64 = "") => {
      if (!voiceEnabled || !text) return;
      speakWithFlowBotVoice({
        text,
        language,
        voice: "Kore",
        mode: "instant",
        inlineAudioBase64,
        onStart: () => setSpeaking(true),
        onLevel: (lvl) => setAudioLevel(lvl),
        onEnd: () => {
          setSpeaking(false);
          setAudioLevel(0);
        },
      });
    },
    [voiceEnabled, language]
  );

  // Derive live FlowBot mood
  const latestMessage = messages[messages.length - 1];
  const botMood = speaking
    ? "speaking"
    : listening
      ? "listening"
      : loading
        ? "thinking"
        : latestMessage?.sender === "bot" && latestMessage.escalated
          ? "empathetic"
          : latestMessage?.sender === "bot" && messages.length > 1
            ? "happy"
            : "greeting";

  const showHelperBubble =
    !isOpen &&
    !anyOverlayOpen &&
    !reaction &&
    !tipsMuted &&
    bubbleVisible &&
    dismissedPath !== location.pathname;

  const launcherMood = reaction
    ? reaction.mood || "happy"
    : showHelperBubble
      ? "greeting"
      : "idle";

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  // Show contextual helper bubble gently after arriving on a route
  useEffect(() => {
    if (tipsMuted || isOpen || anyOverlayOpen) return undefined;
    const timer = window.setTimeout(() => {
      setBubbleVisible(true);
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [location.pathname, tipsMuted, isOpen, anyOverlayOpen]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors
    }
    recognitionRef.current = null;
    setListening(false);
  }, []);

  const launchTour = useCallback(
    (autoPlay = false) => {
      stopListening();
      setIsOpen(false);
      setVoiceOverlayActive(false);
      setXrayActive(false);
      setBubbleVisible(false);
      setDismissedPath(location.pathname);
      setTourAutoPlay(autoPlay);
      setTourActive(true);
    },
    [location.pathname, stopListening]
  );

  const launchXRay = useCallback(() => {
    stopListening();
    setIsOpen(false);
    setTourActive(false);
    setVoiceOverlayActive(false);
    setBubbleVisible(false);
    setXrayActive(true);
  }, [stopListening]);

  const launchVoiceCoPilot = useCallback(() => {
    stopListening();
    setIsOpen(false);
    setTourActive(false);
    setXrayActive(false);
    setBubbleVisible(false);
    setVoiceOverlayActive(true);
  }, [stopListening]);

  // External triggers + Ctrl+Shift+D Presentation Auto-Pilot shortcut
  useEffect(() => {
    const handleOpen = () => {
      setTourActive(false);
      setXrayActive(false);
      setVoiceOverlayActive(false);
      setIsOpen(true);
    };
    const handleStartTourEvent = () => launchTour(false);
    const handleAutoPilotEvent = () => launchTour(true);
    const handleKeyShortcut = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === "d") {
        e.preventDefault();
        launchTour(true);
      }
    };

    window.addEventListener("open-campus-assistant", handleOpen);
    window.addEventListener("start-flowbot-tour", handleStartTourEvent);
    window.addEventListener("start-flowbot-autopilot", handleAutoPilotEvent);
    window.addEventListener("keydown", handleKeyShortcut);
    return () => {
      window.removeEventListener("open-campus-assistant", handleOpen);
      window.removeEventListener("start-flowbot-tour", handleStartTourEvent);
      window.removeEventListener("start-flowbot-autopilot", handleAutoPilotEvent);
      window.removeEventListener("keydown", handleKeyShortcut);
    };
  }, [launchTour]);

  // Close chat with Escape key
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Cleanup speech recognition & speech synthesis on unmount
  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Clear local conversation if auth session changes (prevents cross-user leakage)
  const syncSessionIsolation = useCallback(() => {
    const current = getSessionFingerprint();
    if (current !== sessionFingerprintRef.current) {
      sessionFingerprintRef.current = current;
      setMessages([createInitialMessage()]);
    }
  }, []);

  // Feature 1: "Do It For Me" Agentic Request Pre-fill powered by Gemini FlowBot + Smart Routing
  const runAgenticPrefill = useCallback(
    async (rawText) => {
      let recommendedDeptId = "";
      let recommendedDeptName = "";
      let recommendedServiceId = "";
      let recommendedServiceName = "";
      let recommendedCategory = "other";
      let draftedSubject = buildDraftSubject(rawText);
      let draftedDescription = rawText;
      let spokenReply = "";
      let usedGemini = false;

      try {
        const res = await api.post(
          "/chatbot/flowbot-draft",
          { text: rawText, language },
          { timeout: 25000 }
        );
        const draft = res?.data;
        if (draft && typeof draft === "object") {
          recommendedDeptId = draft.departmentId || "";
          recommendedDeptName = draft.departmentName || "";
          recommendedServiceId = draft.serviceId || "";
          recommendedServiceName = draft.serviceName || "";
          recommendedCategory = draft.category || "other";
          if (draft.subject) draftedSubject = draft.subject;
          if (draft.description) draftedDescription = draft.description;
          if (draft.spokenReply) spokenReply = draft.spokenReply;
          usedGemini = Boolean(draft.usedGemini);
        }
      } catch {
        // Fallback to direct Smart Department Routing if draft endpoint is unreachable
        try {
          const res = await getRoutingRecommendation({
            subject: draftedSubject,
            description: rawText,
          });
          const rec = res?.recommendation || res?.recommended || res;
          if (rec?.department?._id || rec?.departmentId) {
            recommendedDeptId = rec.department?._id || rec.departmentId;
            recommendedDeptName = rec.department?.name || rec.departmentName || "";
          }
          if (rec?.service?._id || rec?.serviceId) {
            recommendedServiceId = rec.service?._id || rec.serviceId;
            recommendedServiceName = rec.service?.name || rec.serviceName || "";
          }
          if (rec?.supportCategory || rec?.recommendedCategory || rec?.service?.relatedSupportCategory) {
            recommendedCategory =
              rec.supportCategory || rec.recommendedCategory || rec.service.relatedSupportCategory;
          }
          if (recommendedServiceName) {
            draftedSubject = `Request for ${recommendedServiceName}`;
            draftedDescription = `Respected Sir/Madam,\n\nI would like to submit a request for ${recommendedServiceName}${
              recommendedDeptName ? ` through ${recommendedDeptName}` : ""
            }. Kindly process my application and let me know if any additional verification is required.\n\nThank you.`;
          }
        } catch {
          // Even if routing endpoint is busy, still open & pre-fill the form
        }
      }

      if (location.pathname !== "/student") {
        navigate("/student", { state: { tab: "helpdesk" } });
      }

      const payload = {
        departmentId: recommendedDeptId,
        serviceId: recommendedServiceId,
        serviceName: recommendedServiceName,
        category: recommendedCategory,
        subject: draftedSubject,
        description: draftedDescription,
      };

      const dispatchPrefill = () => {
        window.dispatchEvent(
          new CustomEvent("campusflow-prefill-request", { detail: payload })
        );
      };
      dispatchPrefill();
      window.setTimeout(dispatchPrefill, 180);

      const routeSummary = recommendedDeptName
        ? `**${recommendedDeptName}**${recommendedServiceName ? ` → **${recommendedServiceName}**` : ""}`
        : "your **Requests & Helpdesk** form";

      const reply =
        spokenReply ||
        `Done! I've drafted your formal request for ${routeSummary} with subject **"${draftedSubject}"**. Review the details and click **Submit Request** whenever you're ready!`;

      return {
        reply,
        sources: recommendedDeptName
          ? [
              {
                type: usedGemini ? "ai" : "routing",
                label: usedGemini
                  ? `FlowBot AI · ${recommendedDeptName}`
                  : `Smart Routing · ${recommendedDeptName}`,
              },
            ]
          : [],
      };
    },
    [language, location.pathname, navigate]
  );

  const handleOpenToggle = () => {
    syncSessionIsolation();
    setBubbleVisible(false);
    setTourActive(false);
    setVoiceOverlayActive(false);
    setXrayActive(false);
    setIsOpen(true);
  };

  const handleCloseChat = () => {
    stopListening();
    stopFlowBotSpeech();
    setSpeaking(false);
    setAudioLevel(0);
    setIsOpen(false);
  };

  const handleDismissBubble = () => {
    setBubbleVisible(false);
    setDismissedPath(location.pathname);
  };

  const handleMuteTips = () => {
    setTipsMuted(true);
    setBubbleVisible(false);
    try {
      localStorage.setItem(TIPS_MUTED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  };

  const handleToggleVoice = () => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopFlowBotSpeech();
        setSpeaking(false);
        setAudioLevel(0);
      }
      return next;
    });
  };

  const handleReset = async () => {
    stopListening();
    setMessages([INITIAL_MESSAGE]);
    setInput("");
    try {
      const guestToken = localStorage.getItem("guestToken");
      await api.post(
        "/chatbot/query",
        { message: "", reset: true },
        guestToken ? { headers: { "x-guest-token": guestToken } } : undefined
      );
    } catch {
      // Ignore reset network errors; local state is already cleared
    }
  };

  const handleActionClick = (action) => {
    if (!action) return;
    navigateToTab(action.route || "/student", action.tab || null);
    if (window.innerWidth < 640) {
      setIsOpen(false);
    }
  };

  // Applies autonomous UI effects & triggers live dashboard data refresh
  const applyAgentEffects = useCallback(
    (data) => {
      if (!data || typeof data !== "object") return;
      const fx = data.uiEffect || {};
      if (fx.theme === "dark" || fx.theme === "light") {
        setTheme(fx.theme);
      }
      if (fx.uiMode === "tour") {
        window.setTimeout(() => launchTour(false), 320);
      } else if (fx.uiMode === "autopilot") {
        window.setTimeout(() => launchTour(true), 320);
      } else if (fx.uiMode === "xray") {
        window.setTimeout(() => launchXRay(), 320);
      }
      if (fx.route || fx.tab) {
        const targetRoute = fx.route || location.pathname;
        const eventName = targetRoute.startsWith("/staff")
          ? "campusflow-staff-navigate"
          : targetRoute.startsWith("/admin")
            ? "campusflow-admin-navigate"
            : "campusflow-navigate";
        navigateToTab(targetRoute, fx.tab || null, eventName);
      }
      if (Array.isArray(data.sync) && data.sync.length > 0) {
        window.dispatchEvent(
          new CustomEvent("campusflow-agent-sync", {
            detail: {
              sync: data.sync,
              createdRequest: data.createdRequest || null,
            },
          })
        );
      }
    },
    [launchTour, launchXRay, location.pathname, navigateToTab]
  );

  const handleConfirmPendingAction = useCallback(
    async (planToConfirm) => {
      const plan = planToConfirm || pendingConfirmation;
      if (!plan || loading) return;
      setPendingConfirmation(null);
      setLoading(true);
      try {
        const res = await api.post(
          "/chatbot/agent-execute",
          { confirmed: true, pendingPlan: plan, language },
          { timeout: 25000 }
        );
        const data = res?.data || {};
        applyAgentEffects(data);
        const replyText = data.response || "Action confirmed and completed.";
        setMessages((prev) => [
          ...prev,
          {
            text: replyText,
            sender: "bot",
            steps: Array.isArray(data.steps) ? data.steps : [],
            executed: Boolean(data.executed),
            sources: normalizeSources(data.sources),
            actions: normalizeActions(data.actions),
            options: normalizeOptions(data.options),
            escalated: false,
          },
        ]);
        speakInChat(replyText);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            text: "I couldn't complete that confirmed action right now. Please try again.",
            sender: "bot",
            sources: [],
            actions: [],
            options: [],
            escalated: false,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [applyAgentEffects, language, loading, pendingConfirmation, speakInChat]
  );

  const handleSend = useCallback(
    async (textArg) => {
      const raw = typeof textArg === "string" ? textArg : input;
      const trimmed = String(raw || "").trim();
      if (!trimmed || loading) return;

      syncSessionIsolation();
      setMessages((prev) => [...prev, { text: trimmed, sender: "user" }]);
      setInput("");

      // Handle voice/text confirmation of a pending destructive action
      if (pendingConfirmation) {
        if (/^(yes|confirm|proceed|do it|ok|haan|ha)$/i.test(trimmed)) {
          await handleConfirmPendingAction(pendingConfirmation);
          return;
        }
        if (/^(no|cancel|stop|nahi)$/i.test(trimmed)) {
          setPendingConfirmation(null);
          setMessages((prev) => [
            ...prev,
            {
              text: "Cancelled — I didn't make any changes.",
              sender: "bot",
              sources: [],
              actions: [],
              options: [],
              escalated: false,
            },
          ]);
          return;
        }
      }

      // Sub-50ms Local Fast-Path for instant UI actions (theme, map, display, verify, nav, tour, xray)
      const intent = detectFlowBotIntent(trimmed, location.pathname);
      if (intent && intent.type !== "prefill_request") {
        if (intent.type === "theme") {
          setTheme(intent.theme);
          const reply = `Switched KIET CampusFlow to **${intent.label}**!`;
          setMessages((prev) => [
            ...prev,
            {
              text: reply,
              sender: "bot",
              steps: [`Applied ${intent.label} instantaneously`],
              executed: true,
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          speakInChat(reply);
          return;
        }
        if (intent.type === "route") {
          navigate(intent.route);
          const reply = `Opening **${intent.label}** right now!`;
          setMessages((prev) => [
            ...prev,
            {
              text: reply,
              sender: "bot",
              steps: [`Navigated to ${intent.label}`],
              executed: true,
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          speakInChat(reply);
          return;
        }
        if (intent.type === "navigate") {
          navigateToTab(location.pathname, intent.tab, intent.event);
          const reply = `Switched you to **${intent.label}**!`;
          setMessages((prev) => [
            ...prev,
            {
              text: reply,
              sender: "bot",
              steps: [`Opened ${intent.label}`],
              executed: true,
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          speakInChat(reply);
          return;
        }
        if (intent.type === "tour") {
          setMessages((prev) => [
            ...prev,
            {
              text: "Starting your interactive **KIET FlowBot Guided Tour** right now!",
              sender: "bot",
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          window.setTimeout(() => launchTour(false), 260);
          return;
        }
        if (intent.type === "autopilot") {
          setMessages((prev) => [
            ...prev,
            {
              text: "Launching **Presentation Auto-Pilot Showcase**! Sit back while I walk through this workspace.",
              sender: "bot",
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          window.setTimeout(() => launchTour(true), 260);
          return;
        }
        if (intent.type === "xray") {
          setMessages((prev) => [
            ...prev,
            {
              text: "Activating **FlowBot X-Ray Mode**! Click any card, chart, or button on the page and I'll explain it.",
              sender: "bot",
              sources: [],
              options: [],
              actions: [],
              escalated: false,
            },
          ]);
          window.setTimeout(() => launchXRay(), 260);
          return;
        }
      }

      // When Auto-Execute is OFF, fall back to draft-only prefill for request triggers
      if (!autoExecute && intent?.type === "prefill_request") {
        setLoading(true);
        try {
          const result = await runAgenticPrefill(intent.rawText);
          setMessages((prev) => [
            ...prev,
            {
              text: result.reply,
              sender: "bot",
              sources: result.sources,
              options: [{ label: "Check required documents", value: "list services" }],
              actions: [],
              escalated: false,
            },
          ]);
          speakInChat(result.reply);
        } finally {
          setLoading(false);
        }
        return;
      }

      setLoading(true);

      try {
        const guestToken = localStorage.getItem("guestToken");
        const endpoint = autoExecute ? "/chatbot/agent-execute" : "/chatbot/query";
        const response = await api.post(
          endpoint,
          { message: trimmed, language },
          {
            timeout: 25000,
            ...(guestToken ? { headers: { "x-guest-token": guestToken } } : {}),
          }
        );

        const data =
          response && response.data && typeof response.data === "object"
            ? response.data
            : {};

        if (data.requiresConfirmation && data.pendingPlan) {
          setPendingConfirmation(data.pendingPlan);
        }

        if (data.executed || data.uiEffect || data.sync) {
          applyAgentEffects(data);
        }

        const replyText =
          typeof data.response === "string" && data.response.trim()
            ? data.response.trim()
            : typeof data.answer === "string" && data.answer.trim()
              ? data.answer.trim()
              : "I could not generate a response right now. Please try rephrasing your question.";

        setMessages((prev) => [
          ...prev,
          {
            text: replyText,
            sender: "bot",
            steps: Array.isArray(data.steps) ? data.steps : [],
            executed: Boolean(data.executed),
            requiresConfirmation: Boolean(data.requiresConfirmation),
            pendingPlan: data.pendingPlan || null,
            options: normalizeOptions(data.options),
            sources: normalizeSources(data.sources),
            actions: normalizeActions(data.actions),
            escalated: Boolean(data.escalated),
          },
        ]);

        speakInChat(replyText);
      } catch (error) {
        const status = error?.response?.status;
        const serverMsg =
          error?.response?.data && typeof error.response.data === "object"
            ? error.response.data.response || error.response.data.message
            : null;

        let fallbackText =
          "I'm having trouble connecting to the CampusFlow Assistant right now. Please try again shortly, or browse Campus Services directly.";

        if (status === 400) {
          fallbackText =
            typeof serverMsg === "string" && serverMsg.trim()
              ? serverMsg
              : "Please enter a valid question for KIET FlowBot.";
        } else if (status === 401 || status === 403) {
          fallbackText =
            "Your session could not be verified. Please sign in again to access personal request details.";
        } else if (status === 429) {
          fallbackText =
            typeof serverMsg === "string" && serverMsg.trim()
              ? serverMsg
              : "You are sending messages too quickly. Please wait a moment and try again.";
        } else if (
          status === 502 ||
          status === 503 ||
          error?.code === "ECONNABORTED"
        ) {
          fallbackText =
            "The assistant service is temporarily busy or unreachable. Please try again in a moment, or open Campus Services directly.";
        } else if (status >= 500) {
          fallbackText =
            "Something went wrong on the server while answering your question. Please try again in a moment.";
        }

        setMessages((prev) => [
          ...prev,
          {
            text: fallbackText,
            sender: "bot",
            sources: [],
            options: [{ label: "Try Campus Services", value: "list services" }],
            actions: [
              { label: "Open Campus Services", route: "/student", tab: "services" },
            ],
            escalated: false,
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [
      applyAgentEffects,
      autoExecute,
      handleConfirmPendingAction,
      input,
      language,
      loading,
      location.pathname,
      launchTour,
      launchXRay,
      navigate,
      navigateToTab,
      pendingConfirmation,
      runAgenticPrefill,
      speakInChat,
      syncSessionIsolation,
    ]
  );

  // Voice Companion autonomous command executor (with <50ms local fast-path + inline audio)
  const handleVoiceCommand = useCallback(
    async (phrase, opts = {}) => {
      const includeAudio = Boolean(opts.includeAudio);
      const voice = opts.voice || "Kore";

      // Voice confirmation of a pending destructive action
      if (pendingConfirmation && /^(yes|confirm|proceed|do it|ok|haan|ha)/i.test(phrase)) {
        const plan = pendingConfirmation;
        setPendingConfirmation(null);
        const res = await api.post(
          "/chatbot/agent-execute",
          { confirmed: true, pendingPlan: plan, language, includeAudio, voice },
          { timeout: 25000 }
        );
        const data = res?.data || {};
        applyAgentEffects(data);
        return {
          closeOverlay: false,
          steps: data.steps || [],
          audioBase64: data.audioBase64 || "",
          reply: (data.response || "Done!").replace(/\*\*/g, ""),
        };
      }

      // Sub-50ms Local Fast-Path for instant UI actions (zero backend wait!)
      const intent = detectFlowBotIntent(phrase, location.pathname);
      if (intent && intent.type !== "prefill_request") {
        if (intent.type === "theme") {
          setTheme(intent.theme);
          return {
            closeOverlay: false,
            steps: [`Switched theme to ${intent.label}`],
            reply: `Switched KIET CampusFlow to ${intent.label}.`,
          };
        }
        if (intent.type === "route") {
          navigate(intent.route);
          return {
            closeOverlay: true,
            steps: [`Opened ${intent.label}`],
            reply: `Opening ${intent.label} for you.`,
          };
        }
        if (intent.type === "navigate") {
          navigateToTab(location.pathname, intent.tab, intent.event);
          return {
            closeOverlay: true,
            steps: [`Switched to ${intent.label}`],
            reply: `Opening ${intent.label}.`,
          };
        }
        if (intent.type === "tour") {
          window.setTimeout(() => launchTour(false), 160);
          return { closeOverlay: true, reply: "Starting your interactive guided tour now." };
        }
        if (intent.type === "autopilot") {
          window.setTimeout(() => launchTour(true), 160);
          return { closeOverlay: true, reply: "Launching Presentation Auto-Pilot showcase." };
        }
        if (intent.type === "xray") {
          window.setTimeout(() => launchXRay(), 160);
          return { closeOverlay: true, reply: "X-Ray Inspector activated. Click any element on screen to inspect it." };
        }
      }

      // Call the Autonomous Campus Agent backend (with optional inline HD audio)
      const guestToken = localStorage.getItem("guestToken");
      const endpoint = autoExecute ? "/chatbot/agent-execute" : "/chatbot/query";
      const response = await api.post(
        endpoint,
        { message: phrase, language, includeAudio, voice },
        {
          timeout: 25000,
          ...(guestToken ? { headers: { "x-guest-token": guestToken } } : {}),
        }
      );
      const data = response?.data || {};

      if (data.requiresConfirmation && data.pendingPlan) {
        setPendingConfirmation(data.pendingPlan);
      }
      if (data.executed || data.uiEffect || data.sync) {
        applyAgentEffects(data);
      }

      const answer =
        typeof data.response === "string" && data.response.trim()
          ? data.response.trim()
          : "I couldn't find an answer for that right now.";

      return {
        closeOverlay: Boolean(data.uiEffect?.uiMode),
        steps: Array.isArray(data.steps) ? data.steps : [],
        audioBase64: data.audioBase64 || "",
        reply: answer.replace(/\*\*/g, ""),
      };
    },
    [
      applyAgentEffects,
      autoExecute,
      language,
      location.pathname,
      launchTour,
      launchXRay,
      navigate,
      navigateToTab,
      pendingConfirmation,
    ]
  );

  const handleToggleMic = () => {
    if (listening) {
      stopListening();
      return;
    }
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();
    if (!SpeechRecognitionCtor) return;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language === "hi" ? "hi-IN" : "en-IN";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onerror = () => {
        recognitionRef.current = null;
        setListening(false);
      };
      recognition.onresult = (event) => {
        const transcript = event?.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setInput(transcript);
          handleSend(transcript);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
    }
  };

  return (
    <>
      {/* FEATURE 5 + GUIDED TOUR OVERLAY */}
      <FlowBotTourOverlay
        active={tourActive}
        steps={tourSteps}
        tourKey={tourKey}
        autoPlay={tourAutoPlay}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        onClose={() => {
          setTourActive(false);
          setTourAutoPlay(false);
        }}
      />

      {/* FEATURE 3: FULL VOICE CO-PILOT OVERLAY */}
      <FlowBotVoiceOverlay
        active={voiceOverlayActive}
        onClose={() => setVoiceOverlayActive(false)}
        onCommand={handleVoiceCommand}
        voiceEnabled={true}
        onToggleVoice={handleToggleVoice}
        language={language}
        onToggleLanguage={() => setLanguage((l) => (l === "hi" ? "en" : "hi"))}
      />

      {/* FEATURE 4: X-RAY INSPECTOR OVERLAY */}
      <FlowBotXRayOverlay
        active={xrayActive}
        onClose={() => setXrayActive(false)}
        onAskFlowBot={(question) => {
          setIsOpen(true);
          window.setTimeout(() => handleSend(question), 160);
        }}
      />

      <div className="chatbot-launcher fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[90] flex flex-col items-end gap-2.5">
        {/* FEATURE 2: LIVE SOCKET.IO REACTIVE BUBBLE */}
        <AnimatePresence>
          {reaction && !isOpen && !anyOverlayOpen && (
            <Motion.div
              key={reaction.id}
              initial={{ opacity: 0, y: 12, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ duration: 0.22, ease: EASE_STANDARD }}
              className="w-[280px] sm:w-[310px] cf-glass-strong rounded-2xl p-3.5 shadow-[var(--shadow-lg)] border border-[#F36621]/50"
              role="status"
              aria-live="assertive"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#F36621] animate-ping" aria-hidden="true" />
                  <p className="font-display font-bold text-xs text-[var(--text-primary)]">
                    {reaction.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={dismissReaction}
                  aria-label="Dismiss live alert"
                  className="p-1 -mt-1 -mr-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1.5">
                {reaction.text}
              </p>
              {reaction.actionLabel && (
                <button
                  type="button"
                  onClick={reaction.action}
                  className="mt-2.5 w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F36621] text-white hover:bg-[#DC5414] text-xs font-semibold transition-colors cursor-pointer"
                >
                  {reaction.actionLabel}
                  <ArrowUpRight size={13} />
                </button>
              )}
            </Motion.div>
          )}
        </AnimatePresence>

        {/* CONTEXTUAL HELPER SPEECH BUBBLE */}
        <AnimatePresence>
          {showHelperBubble && (
            <Motion.div
              initial={{ opacity: 0, y: 10, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.94 }}
              transition={{ duration: 0.22, ease: EASE_STANDARD }}
              className="w-[280px] sm:w-[306px] cf-glass-strong rounded-2xl p-3.5 shadow-[var(--shadow-lg)] border border-[var(--border-color)]"
              role="status"
              aria-live="polite"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#F36621]" aria-hidden="true" />
                  <p className="font-display font-bold text-xs text-[var(--text-primary)]">
                    {greeting.title}
                  </p>
                </div>
                <div className="flex items-center gap-0.5 -mt-1 -mr-1">
                  <button
                    type="button"
                    onClick={handleMuteTips}
                    title="Don't show helper tips again"
                    aria-label="Mute FlowBot helper tips"
                    className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                  >
                    <EyeOff size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={handleDismissBubble}
                    title="Dismiss tip"
                    aria-label="Dismiss tip"
                    className="p-1 rounded-md text-[var(--text-tertiary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1.5">
                {greeting.text}
              </p>

              <div className="grid grid-cols-2 gap-1.5 mt-3">
                <button
                  type="button"
                  onClick={() => launchTour(false)}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F36621] text-white hover:bg-[#DC5414] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Compass size={13} aria-hidden="true" />
                  Guided Tour
                </button>
                <button
                  type="button"
                  onClick={launchVoiceCoPilot}
                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#02324D] text-white hover:bg-[#0A4668] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <AudioLines size={13} aria-hidden="true" />
                  Voice Mode
                </button>
              </div>
            </Motion.div>
          )}
        </AnimatePresence>

        {/* DRAGGABLE FLOATING KIET FLOWBOT COMPANION LAUNCHER */}
        <AnimatePresence>
          {!isOpen && !anyOverlayOpen && (
            <Motion.button
              drag
              dragMomentum={false}
              dragElastic={0.12}
              onDragStart={() => {
                draggedRef.current = true;
              }}
              onDragEnd={() => {
                window.setTimeout(() => {
                  draggedRef.current = false;
                }, 120);
              }}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              whileHover={{ scale: 1.04, y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={{ duration: 0.2, ease: EASE_STANDARD }}
              type="button"
              onClick={() => {
                if (draggedRef.current) return;
                handleOpenToggle();
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                launchVoiceCoPilot();
              }}
              title="Click to chat · Double-click for Live Voice Companion · Drag to move"
              aria-label="Open KIET FlowBot Live Companion"
              aria-expanded={isOpen}
              className="group relative flex items-center gap-2 pl-2 pr-3.5 py-1.5 rounded-full bg-[#02324D] text-white border border-white/15 shadow-[0_12px_28px_rgba(2,50,77,0.34)] hover:bg-[#063E5E] transition-colors cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F36621]"
            >
              <span
                className="relative flex items-center justify-center w-11 h-11 rounded-full bg-white/10 ring-1 ring-white/15"
                aria-hidden="true"
              >
                <FlowBotAvatar mood={launcherMood} size="sm" trackCursor={true} />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#02324D]" />
              </span>
              <span className="hidden sm:flex flex-col items-start text-left pr-0.5">
                <span className="font-display text-xs font-bold leading-tight tracking-tight flex items-center gap-1">
                  KIET FlowBot
                  <Sparkles size={11} className="text-[#F36621]" aria-hidden="true" />
                </span>
                <span className="text-[10px] text-white/75 leading-tight mt-0.5">
                  AI Co-Pilot · Voice · Tour
                </span>
              </span>
            </Motion.button>
          )}
        </AnimatePresence>

        {/* EXPANDED KIET FLOWBOT CHAT WINDOW */}
        <AnimatePresence>
          {isOpen && (
            <Motion.div
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_STANDARD }}
              className="chatbot-window w-[calc(100vw-2rem)] sm:w-[416px] h-[75vh] max-h-[620px] cf-glass-strong flex flex-col overflow-hidden"
              role="dialog"
              aria-label="KIET FlowBot Assistant"
            >
              {/* HEADER */}
              <div className="bg-[#02324D] px-3.5 py-3 text-white flex items-center justify-between border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/10 ring-1 ring-white/15 flex items-center justify-center shrink-0">
                    <FlowBotAvatar
                      mood={botMood}
                      size="sm"
                      trackCursor={true}
                      audioLevel={audioLevel}
                    />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm leading-tight flex items-center gap-1.5 truncate">
                      KIET FlowBot
                      <Sparkles
                        size={13}
                        className="text-[#F36621] shrink-0"
                        aria-hidden="true"
                      />
                    </h3>
                    <p className="text-[11px] text-white/75 flex items-center gap-1.5 mt-0.5 truncate">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          listening
                            ? "bg-[#F36621] animate-pulse"
                            : loading
                              ? "bg-amber-400 animate-pulse"
                              : "bg-emerald-400"
                        }`}
                      />
                      {listening
                        ? "Listening to your voice…"
                        : loading
                          ? "Thinking…"
                          : "AI Co-Pilot · KIET CampusFlow"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAutoExecute((a) => !a)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                      autoExecute
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/35"
                        : "bg-white/10 text-white/70 hover:bg-white/20"
                    }`}
                    title={
                      autoExecute
                        ? "Auto-Execute ON: FlowBot performs actions hands-free"
                        : "Auto-Execute OFF: FlowBot only drafts forms for review"
                    }
                  >
                    <Zap size={10} />
                    {autoExecute ? "Auto" : "Draft"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage((l) => (l === "hi" ? "en" : "hi"))}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                      language === "hi"
                        ? "bg-[#F36621] text-white"
                        : "bg-white/10 text-white/85 hover:bg-white/20"
                    }`}
                    title="Switch between English and Hindi/Hinglish"
                    aria-label="Toggle FlowBot language"
                  >
                    {language === "hi" ? "हिंदी" : "EN"}
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleVoice}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      voiceEnabled
                        ? "bg-white/15 text-[#F36621]"
                        : "text-white/75 hover:text-white hover:bg-white/10"
                    }`}
                    title={voiceEnabled ? "Mute FlowBot voice replies" : "Read FlowBot replies aloud"}
                    aria-label={voiceEnabled ? "Mute voice replies" : "Enable voice replies"}
                  >
                    {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Reset conversation"
                    aria-label="Reset conversation"
                  >
                    <RefreshCcw size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseChat}
                    className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="Close KIET FlowBot"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* CO-PILOT SUPERPOWERS BAR (Tour · Voice · X-Ray · Auto-Demo) */}
              <div className="px-3 py-2 bg-[#01263A] border-b border-white/10 grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => launchTour(false)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/10 hover:bg-[#F36621] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  title="Interactive step-by-step guided tour"
                >
                  <Compass size={12} aria-hidden="true" /> Tour
                </button>
                <button
                  type="button"
                  onClick={launchVoiceCoPilot}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/10 hover:bg-[#F36621] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  title="Hands-free Voice Co-Pilot mode"
                >
                  <AudioLines size={12} aria-hidden="true" /> Voice
                </button>
                <button
                  type="button"
                  onClick={launchXRay}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-white/10 hover:bg-[#F36621] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  title="Click any element on screen to explain it"
                >
                  <ScanSearch size={12} aria-hidden="true" /> X-Ray
                </button>
                <button
                  type="button"
                  onClick={() => launchTour(true)}
                  className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#F36621]/90 hover:bg-[#F36621] text-white text-[11px] font-semibold transition-colors cursor-pointer"
                  title="Presentation Auto-Pilot Showcase (Ctrl+Shift+D)"
                >
                  <PlayCircle size={12} aria-hidden="true" /> Demo
                </button>
              </div>

              {/* MESSAGES */}
              <div
                className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[var(--bg-primary)]"
                aria-live="polite"
              >
                {messages.map((msg, index) => (
                  <Motion.div
                    key={index}
                    variants={messageEntrance}
                    initial="initial"
                    animate="animate"
                    className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`flex gap-2 max-w-[90%] ${
                        msg.sender === "user" ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      {msg.sender === "user" ? (
                        <div className="w-7 h-7 rounded-lg bg-[#F36621] text-white flex items-center justify-center shrink-0 mt-0.5">
                          <User size={14} />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-[#02324D]/10 dark:bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                          <FlowBotAvatar
                            mood={msg.escalated ? "empathetic" : "idle"}
                            size="sm"
                            trackCursor={false}
                            className="w-7 h-7"
                          />
                        </div>
                      )}

                      <div className="space-y-2 min-w-0">
                        {msg.escalated && (
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/12 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-medium">
                            <HeartHandshake size={12} aria-hidden="true" />
                            Human department support available
                          </div>
                        )}

                        <div
                          className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-line break-words ${
                            msg.sender === "user"
                              ? "bg-[#F36621] text-white rounded-tr-sm"
                              : "bg-[var(--surface-card)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-tl-sm shadow-xs"
                          }`}
                        >
                          {renderFormattedText(msg.text)}
                        </div>

                        {/* AUTONOMOUS AGENT ACTION EXECUTION TRACE */}
                        {Array.isArray(msg.steps) && msg.steps.length > 0 && (
                          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-3 py-2 space-y-1">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                              <Zap size={11} />
                              {msg.executed ? "Executed Hands-Free" : "Agent Action"}
                            </p>
                            {msg.steps.map((step, idx) => (
                              <p
                                key={idx}
                                className="text-[11px] text-[var(--text-secondary)] flex items-start gap-1.5"
                              >
                                <CheckCircle2
                                  size={12}
                                  className="text-emerald-500 shrink-0 mt-0.5"
                                />
                                <span>{step}</span>
                              </p>
                            ))}
                          </div>
                        )}

                        {/* CONFIRM-FIRST BUTTONS FOR DESTRUCTIVE ACTIONS */}
                        {msg.requiresConfirmation && msg.pendingPlan && pendingConfirmation && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleConfirmPendingAction(msg.pendingPlan)}
                              className="px-3 py-1.5 rounded-lg bg-[#F36621] hover:bg-[#DC5414] text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              Yes, Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setPendingConfirmation(null)}
                              className="px-3 py-1.5 rounded-lg bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-secondary)] text-xs font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        )}

                        {/* SOURCE REFERENCES */}
                        {Array.isArray(msg.sources) && msg.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {msg.sources.map((src, i) => {
                              const label =
                                typeof src === "string" ? src : src?.label || "";
                              if (!label) return null;
                              return (
                                <span
                                  key={i}
                                  className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-md bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-secondary)]"
                                >
                                  <BookOpen
                                    size={10}
                                    className="text-[#02324D] dark:text-[#F36621]"
                                    aria-hidden="true"
                                  />
                                  {label}
                                </span>
                              );
                            })}
                          </div>
                        )}

                        {/* CLICKABLE WORKFLOW ACTIONS */}
                        {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.actions.map((action, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleActionClick(action)}
                                className="inline-flex items-center gap-1 text-xs py-1.5 px-3 rounded-lg bg-[#02324D] text-white hover:bg-[#0A4668] transition-colors font-medium cursor-pointer"
                              >
                                {action.label}
                                <ArrowUpRight size={13} aria-hidden="true" />
                              </button>
                            ))}
                          </div>
                        )}

                        {/* SUGGESTED FOLLOW-UP OPTIONS */}
                        {Array.isArray(msg.options) && msg.options.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {msg.options.map((opt, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => handleSend(opt.value)}
                                className="text-xs py-1 px-2.5 rounded-full bg-[var(--surface-card)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[#F36621] hover:text-[#F36621] transition-colors font-medium cursor-pointer"
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </Motion.div>
                ))}

                {loading && (
                  <div className="flex justify-start" aria-label="KIET FlowBot is thinking">
                    <div className="bg-[var(--surface-card)] border border-[var(--border-color)] px-3.5 py-2.5 rounded-2xl rounded-tl-sm flex items-center gap-2">
                      <span className="w-1.5 h-1.5 bg-[#F36621] rounded-full animate-bounce" />
                      <span className="w-1.5 h-1.5 bg-[#F36621] rounded-full animate-bounce [animation-delay:0.15s]" />
                      <span className="w-1.5 h-1.5 bg-[#F36621] rounded-full animate-bounce [animation-delay:0.3s]" />
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* INPUT */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="p-3 bg-[var(--surface-card)] border-t border-[var(--border-color)] flex gap-2"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={1000}
                  placeholder={
                    listening
                      ? "Listening… speak your question"
                      : "Ask FlowBot or say 'I need a bonafide certificate'…"
                  }
                  aria-label="Ask KIET FlowBot"
                  className="cf-input text-sm min-h-10 py-2"
                />
                {speechSupported && (
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    disabled={loading}
                    aria-label={listening ? "Stop voice input" : "Speak to KIET FlowBot"}
                    title={listening ? "Stop listening" : "Voice input"}
                    className={`px-3 rounded-[10px] border transition-colors cursor-pointer shrink-0 ${
                      listening
                        ? "bg-[#F36621] text-white border-[#F36621] animate-pulse"
                        : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-color)] hover:border-[#F36621] hover:text-[#F36621]"
                    }`}
                  >
                    {listening ? <MicOff size={16} /> : <Mic size={16} />}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="px-3.5 rounded-[10px] bg-[#F36621] text-white hover:bg-[#DC5414] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
                >
                  <Send size={16} />
                </button>
              </form>
            </Motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
};

const Chatbot = () => (
  <ChatbotErrorBoundary>
    <ChatbotInner />
  </ChatbotErrorBoundary>
);

export default Chatbot;
