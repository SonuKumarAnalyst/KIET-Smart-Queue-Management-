import { Component, useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  MessageSquare,
  X,
  Send,
  Bot,
  User,
  RefreshCcw,
  ArrowUpRight,
  BookOpen,
  HeartHandshake,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";
import api from "../services/api";
import { EASE_STANDARD, messageEntrance } from "../lib/motion";

const INITIAL_MESSAGE = {
  text: "Hello! I'm the KIET CampusFlow Assistant. Ask me about campus services, required documents, live service availability, your support requests, or your active queue ticket.",
  sender: "bot",
  options: [
    { label: "Campus Services", value: "list services" },
    { label: "My Requests", value: "what is the status of my support request" },
    { label: "My Queue Ticket", value: "my ticket status" },
    { label: "Active Departments", value: "list departments" },
  ],
  sources: [],
  actions: [],
  escalated: false,
};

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
        route: typeof item.route === "string" && item.route.startsWith("/") ? item.route : "/student",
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
    console.error("CampusFlow Assistant render error:", error);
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
                Assistant ran into a display error
              </p>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Reset the assistant to continue. Your CampusFlow page is unaffected.
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#02324D] text-white hover:bg-[#0A4668] transition-colors cursor-pointer"
            >
              <RefreshCcw size={13} aria-hidden="true" />
              Reset Assistant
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
  const messagesEndRef = useRef(null);
  const sessionFingerprintRef = useRef(getSessionFingerprint());

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isOpen]);

  useEffect(() => {
    const handleOpen = () => setIsOpen(true);
    window.addEventListener("open-campus-assistant", handleOpen);
    return () => window.removeEventListener("open-campus-assistant", handleOpen);
  }, []);

  // Close with Escape key for keyboard accessibility
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  // Clear local conversation if auth session changes (prevents cross-user leakage)
  const syncSessionIsolation = useCallback(() => {
    const current = getSessionFingerprint();
    if (current !== sessionFingerprintRef.current) {
      sessionFingerprintRef.current = current;
      setMessages([INITIAL_MESSAGE]);
    }
  }, []);

  const handleOpenToggle = () => {
    syncSessionIsolation();
    setIsOpen(true);
  };

  const handleReset = async () => {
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
    const targetRoute = action.route || "/student";
    const targetTab = action.tab || null;

    if (location.pathname !== targetRoute) {
      navigate(targetRoute, targetTab ? { state: { tab: targetTab } } : undefined);
    }
    if (targetTab) {
      window.dispatchEvent(
        new CustomEvent("campusflow-navigate", { detail: { tab: targetTab } })
      );
      setTimeout(() => {
        window.dispatchEvent(
          new CustomEvent("campusflow-navigate", { detail: { tab: targetTab } })
        );
      }, 120);
    }
    if (window.innerWidth < 640) {
      setIsOpen(false);
    }
  };

  const handleSend = async (text = input) => {
    const trimmed = String(text || "").trim();
    if (!trimmed || loading) return;

    syncSessionIsolation();
    setMessages((prev) => [...prev, { text: trimmed, sender: "user" }]);
    setInput("");
    setLoading(true);

    try {
      const guestToken = localStorage.getItem("guestToken");
      const response = await api.post(
        "/chatbot/query",
        { message: trimmed },
        {
          timeout: 15000,
          ...(guestToken ? { headers: { "x-guest-token": guestToken } } : {}),
        }
      );

      const data =
        response && response.data && typeof response.data === "object"
          ? response.data
          : {};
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
          options: normalizeOptions(data.options),
          sources: normalizeSources(data.sources),
          actions: normalizeActions(data.actions),
          escalated: Boolean(data.escalated),
        },
      ]);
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
            : "Please enter a valid question for the assistant.";
      } else if (status === 401 || status === 403) {
        fallbackText =
          "Your session could not be verified. Please sign in again to access personal request details.";
      } else if (status === 429) {
        fallbackText =
          typeof serverMsg === "string" && serverMsg.trim()
            ? serverMsg
            : "You are sending messages too quickly. Please wait a moment and try again.";
      } else if (status === 502 || status === 503 || error?.code === "ECONNABORTED") {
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
          options: [
            { label: "Try Campus Services", value: "list services" },
          ],
          actions: [
            { label: "Open Campus Services", route: "/student", tab: "services" },
          ],
          escalated: false,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="chatbot-launcher fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-[90]">
      <AnimatePresence>
        {!isOpen && (
          <Motion.button
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.18, ease: EASE_STANDARD }}
            type="button"
            onClick={handleOpenToggle}
            aria-label="Open KIET CampusFlow Assistant"
            aria-expanded={isOpen}
            className="flex items-center gap-2.5 pl-4 pr-5 py-3 rounded-full bg-[#02324D] text-white border border-white/15 shadow-[var(--shadow-lg)] hover:bg-[#0A4668] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F36621]"
          >
            <span className="w-2 h-2 rounded-full bg-[#F36621]" aria-hidden="true" />
            <MessageSquare size={18} aria-hidden="true" />
            <span className="text-sm font-semibold hidden sm:inline">
              Campus Assistant
            </span>
          </Motion.button>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isOpen && (
          <Motion.div
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: EASE_STANDARD }}
            className="chatbot-window w-[calc(100vw-2rem)] sm:w-[400px] h-[72vh] max-h-[580px] cf-glass-strong flex flex-col overflow-hidden"
            role="dialog"
            aria-label="KIET CampusFlow Assistant"
          >
            {/* HEADER */}
            <div className="bg-[#02324D] px-4 py-3.5 text-white flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#F36621] text-white flex items-center justify-center shrink-0">
                  <Bot size={18} />
                </div>
                <div>
                  <h3 className="font-display font-bold text-sm leading-tight flex items-center gap-1.5">
                    CampusFlow Assistant
                    <Sparkles size={13} className="text-[#F36621]" aria-hidden="true" />
                  </h3>
                  <p className="text-[11px] text-white/75 flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Context-Aware · KIET Campus Support
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleReset}
                  className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Reset conversation"
                  aria-label="Reset conversation"
                >
                  <RefreshCcw size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Close assistant"
                >
                  <X size={16} />
                </button>
              </div>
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
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        msg.sender === "user"
                          ? "bg-[#F36621] text-white"
                          : "bg-[#02324D] text-white"
                      }`}
                    >
                      {msg.sender === "user" ? <User size={14} /> : <Bot size={14} />}
                    </div>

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
                <div className="flex justify-start" aria-label="Assistant is typing">
                  <div className="bg-[var(--surface-card)] border border-[var(--border-color)] px-3.5 py-2.5 rounded-2xl rounded-tl-sm flex gap-1.5">
                    <span className="w-1.5 h-1.5 bg-[var(--text-tertiary)] rounded-full animate-bounce" />
                    <span className="w-1.5 h-1.5 bg-[var(--text-tertiary)] rounded-full animate-bounce [animation-delay:0.15s]" />
                    <span className="w-1.5 h-1.5 bg-[var(--text-tertiary)] rounded-full animate-bounce [animation-delay:0.3s]" />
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
                placeholder="Ask about services, documents, or requests…"
                aria-label="Ask KIET CampusFlow Assistant"
                className="cf-input text-sm min-h-10 py-2"
              />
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
  );
};

const Chatbot = () => (
  <ChatbotErrorBoundary>
    <ChatbotInner />
  </ChatbotErrorBoundary>
);

export default Chatbot;
