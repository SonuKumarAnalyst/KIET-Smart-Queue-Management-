import { GoogleGenAI } from "@google/genai";
import { sanitizeText } from "../utils/supportUtils.js";

const DEFAULT_MODEL =
  process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== "gemini-helium"
    ? process.env.GEMINI_MODEL
    : "gemini-3.1-flash-lite";
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 9000);
const FAST_GEN_CONFIG = { thinking_level: "minimal" };
const MAX_HISTORY_TURNS = 6;
const sessionHistory = new Map();

function withTimeout(promise, ms = GEMINI_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Gemini timed out after ${ms}ms`)), ms)
    ),
  ]);
}

const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-lite-tts";
const TTS_ALLOWED_VOICES = new Set(["Kore", "Puck", "Aoede", "Charon", "Fenrir"]);
const ttsCache = new Map();
const MAX_TTS_CACHE = 25;

let cachedClient = null;
let cachedBetaClient = null;
let cachedKey = null;

function getGeminiClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedBetaClient = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1beta" },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function getBetaGeminiClient() {
  getGeminiClient();
  return cachedBetaClient;
}

export function isGeminiConfigured() {
  return Boolean((process.env.GEMINI_API_KEY || "").trim());
}

export function clearGeminiSession(sessionKey) {
  if (sessionKey) {
    sessionHistory.delete(sessionKey);
  }
}

function safeParseJson(text) {
  if (!text || typeof text !== "string") return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown fences if model wrapped JSON
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced && fenced[1]) {
      try {
        return JSON.parse(fenced[1].trim());
      } catch {
        return null;
      }
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * Clean deterministic fallback when Gemini is unavailable — never dumps raw spoken filler
 * like "so help me how to fill the form in this platform" into Subject or Description.
 */
export function buildCleanFallbackDraft({ rawText, routingResult }) {
  const rec = routingResult?.recommended || null;
  const serviceName = rec?.serviceName || "";
  const departmentName = rec?.departmentName || "";
  const departmentId = rec?.departmentId || "";
  const serviceId = rec?.serviceId || "";
  const category = rec?.supportCategory || "other";

  // Strip conversational filler clauses if no serviceName was matched
  const cleanedPhrase = sanitizeText(rawText || "", 180)
    .replace(/\b(so\s+)?(please\s+)?(help\s+me(\s+how)?|tell\s+me(\s+how)?|guide\s+me(\s+how)?)\s+to\s+fill.*$/i, "")
    .replace(/\b(in\s+this\s+platform|on\s+this\s+website|right\s+now|please)\b/gi, "")
    .replace(/^(hi|hello|hey|flowbot|i\s+need|i\s+want|apply\s+for|submit\s+a\s+request\s+for|request\s+for)\s+/i, "")
    .replace(/^a\s+/i, "")
    .replace(/\bbona\s+fide\b/gi, "Bonafide")
    .replace(/[.,;:\s]+$/, "")
    .trim();

  const subject = serviceName
    ? `Request for ${serviceName}`
    : cleanedPhrase
      ? `Request for ${cleanedPhrase.charAt(0).toUpperCase()}${cleanedPhrase.slice(1)}`
      : "Campus Service Request";

  const description = serviceName
    ? `Respected Sir/Madam,\n\nI would like to submit a request for ${serviceName}${
        departmentName ? ` through ${departmentName}` : ""
      }. Kindly process my application and let me know if any additional verification or supporting documents are required.\n\nThank you.`
    : `Respected Sir/Madam,\n\nI am submitting this request regarding ${
        cleanedPhrase || "a campus service"
      }. Kindly review and assist me with the required next steps.\n\nThank you.`;

  const spokenReply = serviceName
    ? `I've selected ${departmentName} and drafted a clean request for ${serviceName}. Review the Subject and Description, attach any required documents after submitting, and click Submit Request when ready!`
    : `I've opened your Service Request form and drafted a clean request for you. Select the best department if needed and click Submit Request!`;

  return {
    usedGemini: false,
    departmentId,
    departmentName,
    serviceId,
    serviceName,
    category,
    subject,
    description,
    spokenReply,
  };
}

/**
 * Uses Gemini Helium structured JSON output to turn any messy spoken/typed English or Hinglish
 * sentence into a polished, formal KIET university service request grounded in real DB services.
 */
export async function draftServiceRequestWithGemini({
  rawText,
  routingResult,
  departments = [],
  campusServices = [],
  language = "en",
}) {
  const fallback = buildCleanFallbackDraft({ rawText, routingResult });
  const client = getGeminiClient();
  if (!client) return fallback;
  const isHindi = language === "hi";

  const catalog = campusServices.slice(0, 30).map((s) => ({
    serviceId: s.id,
    serviceName: s.name,
    departmentId: s.departmentId,
    departmentName: s.departmentName,
    supportCategory: s.supportCategory || "other",
    requiredDocs: (s.documentRequirements || [])
      .filter((d) => d.mandatory !== false)
      .map((d) => d.name)
      .slice(0, 4),
  }));

  const deptList = departments.map((d) => ({
    departmentId: d.id,
    departmentName: d.name,
  }));

  const prompt = [
    "You are KIET FlowBot, the AI Co-Pilot for KIET CampusFlow (KIET Deemed to be University, Ghaziabad).",
    "A student spoke or typed a request to get help filling a campus service request form.",
    `Student utterance: ${JSON.stringify(sanitizeText(rawText, 500))}`,
    `Deterministic Smart Routing match: ${JSON.stringify(routingResult?.recommended || null)}`,
    `Available KIET Departments: ${JSON.stringify(deptList)}`,
    `Available KIET Services: ${JSON.stringify(catalog)}`,
    "",
    "Rules:",
    "1. Pick the BEST matching departmentId, serviceId, and supportCategory ONLY from the provided lists (never invent IDs or names). Allowed categories: term-registration, college-email, erp, documents, other.",
    "2. Write a crisp, formal, concise `subject` (4-9 words, e.g., 'Request for Bonafide Certificate'). NEVER include conversational filler like 'so help me how to fill the form' or 'in this platform'.",
    "3. Write a polite, formal university `description` (2-4 sentences, starting with 'Respected Sir/Madam,') suitable to submit directly to the KIET department. ALWAYS write `subject` and `description` in clean formal English regardless of the student's spoken language, incorporating any real details the student mentioned while removing meta-instructions about filling the form.",
    isHindi
      ? "4. Write a friendly, natural `spokenReply` (1-2 sentences) in Hindi/Hinglish (Devanagari or easy Hinglish) telling the student what you filled in English for them, mentioning any mandatory documents from `requiredDocs` if applicable, and inviting them to review & click Submit Request."
      : "4. Write a friendly, concise `spokenReply` (1-2 sentences) in English telling the student what you filled for them, mentioning any mandatory documents from `requiredDocs` if applicable, and inviting them to review & click Submit Request.",
  ].join("\n");

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: DEFAULT_MODEL,
        input: prompt,
        store: false,
        generation_config: FAST_GEN_CONFIG,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              departmentId: { type: "string" },
              serviceId: { type: "string" },
              category: {
                type: "string",
                enum: ["term-registration", "college-email", "erp", "documents", "other"],
              },
              subject: { type: "string" },
              description: { type: "string" },
              spokenReply: { type: "string" },
            },
            required: ["subject", "description", "spokenReply", "category"],
          },
        },
      })
    );

    const parsed = safeParseJson(interaction?.output_text);
    if (!parsed || !parsed.subject || !parsed.description) {
      return fallback;
    }

    // Verify AI-selected IDs strictly against real MongoDB records
    const matchedService = campusServices.find(
      (s) => s.id === parsed.serviceId
    );
    const matchedDept = departments.find(
      (d) =>
        d.id === (matchedService?.departmentId || parsed.departmentId)
    );

    const allowedCategories = new Set([
      "term-registration",
      "college-email",
      "erp",
      "documents",
      "other",
    ]);
    const finalCategory = allowedCategories.has(parsed.category)
      ? parsed.category
      : matchedService?.supportCategory || fallback.category;

    return {
      usedGemini: true,
      departmentId: matchedDept?.id || fallback.departmentId,
      departmentName: matchedDept?.name || fallback.departmentName,
      serviceId: matchedService?.id || fallback.serviceId,
      serviceName: matchedService?.name || fallback.serviceName,
      category: finalCategory,
      subject: sanitizeText(parsed.subject, 140) || fallback.subject,
      description: sanitizeText(parsed.description, 1500) || fallback.description,
      spokenReply: sanitizeText(parsed.spokenReply, 320) || fallback.spokenReply,
    };
  } catch (err) {
    console.warn("Gemini draft fallback:", err?.message || "request failed");
    return fallback;
  }
}

/**
 * Powers /api/chatbot/query with Gemini Helium grounded strictly in live MongoDB CampusFlow context.
 */
export async function answerCampusQueryWithGemini({
  message,
  sessionKey,
  context,
  language = "en",
}) {
  const client = getGeminiClient();
  if (!client) return null;
  const isHindi = language === "hi";

  const history = sessionHistory.get(sessionKey) || [];
  const compactServices = (context.campusServices || []).slice(0, 28).map((s) => ({
    name: s.name,
    department: s.departmentName,
    category: s.category,
    availability: s.liveAvailability?.status || "not-updated",
    note: s.liveAvailability?.operationalNote || "",
    location: s.location || "",
    hours: s.operatingHours || s.liveAvailability?.scheduleSummary || "",
    docs: (s.documentRequirements || []).map(
      (d) => `${d.name}${d.mandatory === false ? " (optional)" : " (mandatory)"}`
    ),
    supportsDigitalRequest: s.supportsDigitalRequest,
  }));

  const compactContext = {
    authenticated: context.authenticated,
    role: context.role,
    departments: (context.departments || []).map((d) => ({
      name: d.name,
      description: d.description,
    })),
    campusServices: compactServices,
    myRequests: (context.studentRequests || []).slice(0, 6),
    myActiveTicket: context.activeTicket || null,
    routingSuggestion: context.routingSuggestion?.recommended || null,
  };

  const recentTurns = history
    .slice(-MAX_HISTORY_TURNS)
    .map((t) => `${t.role === "user" ? "User" : "FlowBot"}: ${t.text}`)
    .join("\n");

  const systemPrompt = [
    "You are KIET FlowBot, the official AI Campus Companion for KIET CampusFlow (KIET Deemed to be University, Ghaziabad).",
    "Answer concisely, warmly, and accurately using ONLY the live JSON CampusFlow context below. NEVER invent timings, room numbers, policies, request IDs, or staff replies.",
    "If a service's availability is 'not-updated', say 'Availability not updated' instead of claiming it is open.",
    "If the student expresses frustration, urgency, or a rejected document, respond empathetically and set escalated=true.",
    isHindi
      ? "Respond naturally in friendly Hindi (Devanagari script mixed with common English campus terms like 'Bonafide Certificate', 'Queue', 'Requests & Help'). Keep action labels and source labels concise."
      : "Respond in clear, concise English.",
    "Include relevant `sources` (e.g. service names or request CF-IDs), helpful CampusFlow navigation `actions` (allowed tabs for /student: dashboard, services, join, helpdesk, appointments), and 2-3 short follow-up `options`.",
    "",
    `Live CampusFlow Context:\n${JSON.stringify(compactContext)}`,
    recentTurns ? `\nRecent Conversation:\n${recentTurns}` : "",
    `\nCurrent User Message: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: DEFAULT_MODEL,
        input: systemPrompt,
        store: false,
        generation_config: FAST_GEN_CONFIG,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              response: { type: "string" },
              sources: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    type: { type: "string" },
                    label: { type: "string" },
                  },
                  required: ["label"],
                },
              },
              actions: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    route: { type: "string" },
                    tab: { type: "string" },
                  },
                  required: ["label", "route"],
                },
              },
              options: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    label: { type: "string" },
                    value: { type: "string" },
                  },
                  required: ["label", "value"],
                },
              },
              escalated: { type: "boolean" },
            },
            required: ["response"],
          },
        },
      })
    );

    const parsed = safeParseJson(interaction?.output_text);
    if (!parsed || typeof parsed.response !== "string" || !parsed.response.trim()) {
      return null;
    }

    const updatedHistory = [
      ...history,
      { role: "user", text: sanitizeText(message, 300) },
      { role: "bot", text: sanitizeText(parsed.response, 400) },
    ].slice(-MAX_HISTORY_TURNS * 2);
    sessionHistory.set(sessionKey, updatedHistory);

    return {
      response: parsed.response.trim(),
      sources: Array.isArray(parsed.sources) ? parsed.sources.slice(0, 4) : [],
      actions: Array.isArray(parsed.actions) ? parsed.actions.slice(0, 3) : [],
      options: Array.isArray(parsed.options) ? parsed.options.slice(0, 4) : [],
      escalated: Boolean(parsed.escalated),
    };
  } catch (err) {
    console.warn("Gemini query fallback:", err?.message || "request failed");
    return null;
  }
}

/**
 * Feature 1: AI Document Pre-Check Scanner (Gemini Vision)
 * Inspects an uploaded image or PDF in memory before official submission to catch
 * blurry photos, cropped text, or wrong document types. Never logs file contents.
 */
export async function precheckDocumentWithGemini({
  buffer,
  mimeType,
  expectedDocName = "Required Document",
  serviceName = "Campus Service",
}) {
  const fallback = {
    usedGemini: false,
    status: "ready",
    confidence: "medium",
    summary: `File format (${mimeType}) and size look valid for "${expectedDocName}". Ensure text is clearly readable before uploading.`,
    tips: [
      "Verify all four corners of the document are visible.",
      "Ensure your name, ID number, and dates are legible.",
    ],
  };

  const client = getGeminiClient();
  if (!client || !buffer || !mimeType) return fallback;

  const base64Data = buffer.toString("base64");
  const isPdf = mimeType === "application/pdf";
  const partType = isPdf ? "document" : "image";

  const prompt = [
    "You are KIET FlowBot Document Pre-Check Scanner for KIET CampusFlow.",
    `A student is about to upload a file for: "${sanitizeText(expectedDocName, 120)}" (Service: "${sanitizeText(serviceName, 120)}").`,
    "Inspect the attached file for:",
    "1. Clarity & readability (is it blurry, too dark, heavily cropped, or upside-down?).",
    "2. Document relevance (does it plausibly look like the expected campus/academic/identity/fee document, or is it clearly an unrelated photo like a selfie/meme/blank image?).",
    "",
    "IMPORTANT: This is an advisory pre-check only — official verification is still performed by KIET department staff. Do NOT extract or echo sensitive personal numbers (like full Aadhaar/bank/phone numbers) in your response.",
    "Return JSON with:",
    "- status: 'ready' (clear and matches), 'warning' (usable or partial, e.g., slightly blurry/cropped/uncertain), or 'mismatch' (clearly wrong document type, blank, or unreadable).",
    "- confidence: 'high' | 'medium' | 'low'",
    "- summary: 1-2 concise, helpful sentences.",
    "- tips: array of 1-3 short actionable tips.",
  ].join("\n");

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: DEFAULT_MODEL,
        input: [
          { type: "text", text: prompt },
          { type: partType, data: base64Data, mime_type: mimeType },
        ],
        store: false,
        generation_config: FAST_GEN_CONFIG,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              status: { type: "string", enum: ["ready", "warning", "mismatch"] },
              confidence: { type: "string", enum: ["high", "medium", "low"] },
              summary: { type: "string" },
              tips: { type: "array", items: { type: "string" } },
            },
            required: ["status", "summary", "tips"],
          },
        },
      }),
      12000
    );

    const parsed = safeParseJson(interaction?.output_text);
    if (!parsed || !parsed.summary) return fallback;

    return {
      usedGemini: true,
      status: ["ready", "warning", "mismatch"].includes(parsed.status)
        ? parsed.status
        : "warning",
      confidence: ["high", "medium", "low"].includes(parsed.confidence)
        ? parsed.confidence
        : "medium",
      summary: sanitizeText(parsed.summary, 360),
      tips: Array.isArray(parsed.tips)
        ? parsed.tips.slice(0, 3).map((t) => sanitizeText(t, 160)).filter(Boolean)
        : fallback.tips,
    };
  } catch (err) {
    console.warn("Gemini Vision precheck fallback:", err?.message || "request failed");
    return fallback;
  }
}

/**
 * Feature 3: Staff AI Reply Co-Pilot & Thread Summarizer
 */
export async function assistStaffWithRequest({ request, mode = "reply" }) {
  const isSummary = mode === "summary";
  const docs = (request.submittedDocuments || []).map((d) => ({
    name: d.documentName,
    status: d.status,
    rejectionReason: d.rejectionReason || "",
  }));
  const responses = (request.responses || []).slice(-6).map((r) => ({
    staffName: r.staffName || "Staff",
    message: r.message,
    statusAfter: r.statusAfter || "",
  }));

  const fallback = isSummary
    ? {
        usedGemini: false,
        mode: "summary",
        bullets: [
          `Request ${request.referenceId}: "${request.subject}" currently marked "${request.status}".`,
          `Documents attached: ${docs.length} (${docs.filter((d) => d.status === "verified").length} verified, ${docs.filter((d) => d.status === "pending").length} pending).`,
          responses.length > 0
            ? `Latest staff update: "${responses[responses.length - 1].message.slice(0, 120)}"`
            : "No staff responses have been posted yet.",
        ],
      }
    : {
        usedGemini: false,
        mode: "reply",
        suggestedStatus: request.status === "open" ? "in-progress" : request.status,
        draftReply: `Dear Student,\n\nWe have received your request (${request.referenceId}) regarding "${request.subject}". Our department is currently reviewing the details and will update you shortly.\n\nRegards,\n${request.department?.name || "KIET Department Office"}`,
      };

  const client = getGeminiClient();
  if (!client) return fallback;

  const safePayload = {
    referenceId: request.referenceId,
    departmentName: request.department?.name || "Department",
    serviceName: request.serviceName || "",
    category: request.category,
    status: request.status,
    subject: request.subject,
    description: sanitizeText(request.description || "", 800),
    documents: docs,
    recentResponses: responses,
  };

  const prompt = isSummary
    ? [
        "You are KIET FlowBot Staff Co-Pilot. Summarize this campus service request in 3 concise, factual bullet points for the assigned department staff member.",
        "Highlight: (1) core student issue, (2) document verification status / blockers, (3) current progress or next step.",
        `Request JSON: ${JSON.stringify(safePayload)}`,
      ].join("\n")
    : [
        "You are KIET FlowBot Staff Co-Pilot for KIET Deemed to be University.",
        "Draft a polite, clear, professional reply from department staff to the student based ONLY on the facts in the Request JSON.",
        "If any document is rejected or pending, mention it clearly. Never invent room numbers, timings, or fees not present in the JSON.",
        "Also suggest the most appropriate next status from: open, in-progress, visit-required, resolved, closed.",
        `Request JSON: ${JSON.stringify(safePayload)}`,
      ].join("\n");

  try {
    const schema = isSummary
      ? {
          type: "object",
          properties: {
            bullets: { type: "array", items: { type: "string" } },
          },
          required: ["bullets"],
        }
      : {
          type: "object",
          properties: {
            draftReply: { type: "string" },
            suggestedStatus: {
              type: "string",
              enum: ["open", "in-progress", "visit-required", "resolved", "closed"],
            },
          },
          required: ["draftReply", "suggestedStatus"],
        };

    const interaction = await withTimeout(
      client.interactions.create({
        model: DEFAULT_MODEL,
        input: prompt,
        store: false,
        generation_config: FAST_GEN_CONFIG,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema,
        },
      })
    );

    const parsed = safeParseJson(interaction?.output_text);
    if (!parsed) return fallback;

    if (isSummary) {
      const bullets = Array.isArray(parsed.bullets)
        ? parsed.bullets.slice(0, 4).map((b) => sanitizeText(b, 220)).filter(Boolean)
        : fallback.bullets;
      return { usedGemini: true, mode: "summary", bullets };
    }

    return {
      usedGemini: true,
      mode: "reply",
      draftReply: sanitizeText(parsed.draftReply, 1500) || fallback.draftReply,
      suggestedStatus: [
        "open",
        "in-progress",
        "visit-required",
        "resolved",
        "closed",
      ].includes(parsed.suggestedStatus)
        ? parsed.suggestedStatus
        : fallback.suggestedStatus,
    };
  } catch (err) {
    console.warn("Gemini staff assist fallback:", err?.message || "request failed");
    return fallback;
  }
}

/**
 * Feature 4: Admin / Staff AI Executive Briefing
 * Turns real MongoDB Service Intelligence aggregations into a dean-ready executive summary.
 */
export async function generateExecutiveBriefing({ summaryData, scope = "admin" }) {
  const ov = summaryData?.overview || {};
  const fallback = {
    usedGemini: false,
    headline: `Campus Operations Snapshot: ${ov.totalRequests ?? 0} Total Service Requests`,
    bullets: [
      `Resolution rate stands at ${ov.resolutionRate ?? 0}% with ${ov.openRequests ?? 0} open and ${ov.inProgressRequests ?? 0} in-progress requests.`,
      ov.avgResolutionHours != null
        ? `Average resolution time is ${ov.avgResolutionHours} hours across the selected period.`
        : "Average resolution time will populate as more requests reach resolved status.",
      `${summaryData?.recommendations?.length || 0} operational insight(s) flagged for review.`,
    ],
    topPriority:
      summaryData?.recommendations?.[0]?.title ||
      "Continue monitoring active queues and pending service requests.",
  };

  const client = getGeminiClient();
  if (!client) return fallback;

  const compactMetrics = {
    scope,
    overview: summaryData?.overview || {},
    topDepartments: (summaryData?.requests?.byDepartment || []).slice(0, 6),
    topServices: (summaryData?.requests?.byService || []).slice(0, 6),
    bottlenecks: (summaryData?.performance?.bottlenecks || []).slice(0, 4),
    queues: {
      liveWaiting: summaryData?.queues?.liveSummary?.totalWaiting ?? 0,
      liveServing: summaryData?.queues?.liveSummary?.totalServing ?? 0,
      avgWaitMinutes: summaryData?.queues?.historicalSummary?.avgWaitMinutes ?? null,
    },
    forecasts: (summaryData?.forecasts?.predictions || []).slice(0, 3),
    recommendations: (summaryData?.recommendations || []).slice(0, 4).map((r) => ({
      severity: r.severity,
      title: r.title,
      detail: r.detail,
    })),
  };

  const prompt = [
    "You are KIET FlowBot Executive Analyst for KIET Deemed to be University leadership.",
    "Write a sharp, data-grounded operational briefing based ONLY on the real MongoDB metrics below. Never invent statistics.",
    "Clearly label any forecast mention as directional/estimated, never guaranteed.",
    `Metrics JSON: ${JSON.stringify(compactMetrics)}`,
    "Return JSON with: headline (1 short executive title), bullets (array of 4 concise data-backed bullet points), topPriority (1 concrete recommended action for leadership).",
  ].join("\n");

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: DEFAULT_MODEL,
        input: prompt,
        store: false,
        generation_config: FAST_GEN_CONFIG,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              headline: { type: "string" },
              bullets: { type: "array", items: { type: "string" } },
              topPriority: { type: "string" },
            },
            required: ["headline", "bullets", "topPriority"],
          },
        },
      })
    );

    const parsed = safeParseJson(interaction?.output_text);
    if (!parsed || !parsed.headline) return fallback;

    return {
      usedGemini: true,
      headline: sanitizeText(parsed.headline, 160),
      bullets: Array.isArray(parsed.bullets)
        ? parsed.bullets.slice(0, 5).map((b) => sanitizeText(b, 240)).filter(Boolean)
        : fallback.bullets,
      topPriority: sanitizeText(parsed.topPriority, 240) || fallback.topPriority,
    };
  } catch (err) {
    console.warn("Gemini briefing fallback:", err?.message || "request failed");
    return fallback;
  }
}

/**
 * Feature 1 (FlowBot 3.0): Expressive Human-Like Gemini 3.8 Flash-Lite TTS
 * Returns base64 WAV audio so FlowBot speaks with real human intonation & drives live lip-sync.
 */
export async function synthesizeFlowBotSpeech({
  text,
  language = "en",
  voice = "Kore",
}) {
  const client = getBetaGeminiClient();
  if (!client) return null;

  const cleaned = sanitizeText(String(text || "").replace(/\*\*/g, ""), 420);
  if (!cleaned) return null;

  const safeVoice = TTS_ALLOWED_VOICES.has(voice) ? voice : "Kore";
  const langCode = language === "hi" ? "hi-IN" : "en-IN";
  const cacheKey = `${safeVoice}|${langCode}|${cleaned}`;

  if (ttsCache.has(cacheKey)) {
    return ttsCache.get(cacheKey);
  }

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: TTS_MODEL,
        input: cleaned,
        store: false,
        response_modalities: ["audio"],
        generation_config: {
          speech_config: [{ voice: safeVoice, language: langCode }],
        },
      }),
      12000
    );

    const audio = interaction?.output_audio;
    if (!audio?.data) return null;

    const result = {
      usedGemini: true,
      voice: safeVoice,
      mimeType: audio.mime_type || "audio/wav",
      audioBase64: audio.data,
    };

    if (ttsCache.size >= MAX_TTS_CACHE) {
      const firstKey = ttsCache.keys().next().value;
      ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, result);
    return result;
  } catch (err) {
    console.warn("Gemini TTS fallback:", err?.message || "speech generation failed");
    return null;
  }
}
