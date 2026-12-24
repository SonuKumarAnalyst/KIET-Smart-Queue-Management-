import jwt from "jsonwebtoken";
import Department from "../models/Department.js";
import SupportRequest from "../models/SupportRequest.js";
import Ticket from "../models/Ticket.js";
import Queue from "../models/Queue.js";
import TokenBlacklist from "../models/TokenBlacklist.js";
import { serializeService } from "../utils/serviceUtils.js";
import { sanitizeText, serializeSupportRequest } from "../utils/supportUtils.js";
import { calculatePosition } from "../utils/queueUtils.js";
import { recommendDepartmentRouting } from "../services/routing.service.js";
import { getDemoScopeFilter, isDemoModeEnabled } from "../utils/demoMode.js";
import {
  answerCampusQueryWithGemini,
  clearGeminiSession,
  draftServiceRequestWithGemini,
  isGeminiConfigured,
  synthesizeFlowBotSpeech,
} from "../services/geminiFlowBot.service.js";
import {
  executePlannedAgentAction,
  planAgentAction,
} from "../services/flowbotAgent.service.js";

const CHATBOT_BASE_URL = process.env.CHATBOT_URL || "http://localhost:8005";
const PYTHON_AI_SERVICE_URL = `${CHATBOT_BASE_URL}/chat`;
const CHATBOT_TIMEOUT_MS = Number(process.env.CHATBOT_TIMEOUT_MS || 12000);

// Lightweight in-memory rate limiter (per user/IP: max 25 queries / 60s)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;
const rateBuckets = new Map();

const checkRateLimit = (key) => {
  const now = Date.now();
  const bucket = rateBuckets.get(key) || { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + RATE_LIMIT_WINDOW_MS;
  }
  bucket.count += 1;
  rateBuckets.set(key, bucket);
  return bucket.count <= RATE_LIMIT_MAX;
};

/**
 * Verifies optional Bearer JWT strictly on the server (never trusts client-supplied userId/role).
 */
const resolveVerifiedIdentity = async (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const token = authHeader.split(" ")[1];
      const blacklisted = await TokenBlacklist.findOne({ token }).lean();
      if (!blacklisted) {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.isDemo && !isDemoModeEnabled()) {
          return {
            authenticated: false,
            isDemo: false,
            userId: "anonymous",
            role: "guest",
            sessionKey: `anon_${req.ip || "local"}`,
          };
        }
        return {
          authenticated: true,
          isDemo: Boolean(decoded.isDemo),
          userId: String(decoded.id),
          role: decoded.role || "student",
          sessionKey: `${decoded.isDemo ? "demo_" : ""}user_${decoded.id}`,
        };
      }
    } catch {
      // Invalid or expired JWT -> fall back to anonymous/guest
    }
  }

  const guestToken = req.headers["x-guest-token"];
  if (guestToken && typeof guestToken === "string" && guestToken.trim().length >= 8) {
    const cleanGuest = sanitizeText(guestToken, 80);
    return {
      authenticated: false,
      userId: cleanGuest,
      role: "guest",
      sessionKey: `guest_${cleanGuest}`,
    };
  }

  return {
    authenticated: false,
    userId: "anonymous",
    role: "guest",
    sessionKey: `anon_${req.ip || "local"}`,
  };
};

/**
 * Builds a strictly scoped, privacy-safe CampusFlow context snapshot for the assistant.
 * Never includes private document file contents, storageKeys, passwords, or other users' data.
 */
const buildSafeAssistantContext = async (identity, message = "") => {
  // 1. Active departments & active campus services (strictly isolated by demo scope)
  const demoFilter = getDemoScopeFilter(Boolean(identity.isDemo));
  const deptDocs = await Department.find({ isActive: true, ...demoFilter })
    .select("_id name description isActive services createdAt updatedAt")
    .sort({ name: 1 });

  const departments = deptDocs.map((d) => ({
    id: d._id.toString(),
    name: d.name,
    description: d.description || "",
  }));

  const campusServices = [];
  for (const dept of deptDocs) {
    for (const svc of dept.services || []) {
      if (svc.isActive === false) continue;
      const s = serializeService(dept, svc);
      campusServices.push({
        id: s._id.toString(),
        name: s.name,
        departmentId: dept._id.toString(),
        departmentName: dept.name,
        category: s.category,
        shortDescription: s.shortDescription,
        detailedDescription: s.detailedDescription,
        location: s.location,
        operatingHours: s.operatingHours,
        contactInfo: s.contactInfo,
        estimatedDuration: s.estimatedDuration,
        supportsDigitalRequest: s.supportsDigitalRequest,
        supportsAppointment: s.supportsAppointment,
        supportCategory: s.supportCategory,
        instructions: (s.instructions || []).slice(0, 8),
        documentRequirements: (s.documentRequirements || []).map((doc) => ({
          name: doc.name,
          mandatory: doc.mandatory !== false,
          description: doc.description || "",
          allowDigitalUpload: doc.allowDigitalUpload !== false,
          acceptedFormats: doc.acceptedFormats || ["pdf", "jpg", "jpeg", "png"],
          maxSizeMB: doc.maxSizeMB || 5,
          requiresVerification: doc.requiresVerification !== false,
        })),
        liveAvailability: {
          status: s.liveAvailability.status,
          operationalNote: s.liveAvailability.operationalNote || "",
          expectedReopenAt: s.liveAvailability.expectedReopenAt || null,
          scheduleConfigured: s.liveAvailability.scheduleConfigured,
          scheduleSummary: s.liveAvailability.scheduleSummary || "",
          lastUpdatedAt: s.liveAvailability.lastUpdatedAt || null,
        },
      });
    }
  }

  // 2. Owning student's support requests (strictly filtered by verified identity.userId)
  let studentRequests = [];
  if (identity.authenticated && identity.role === "student") {
    const reqDocs = await SupportRequest.find({
      student: identity.userId,
      ...demoFilter,
    })
      .populate("department", "name")
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .limit(8);

    studentRequests = reqDocs.map((doc) => {
      const s = serializeSupportRequest(doc);
      const latestResp =
        s.responses.length > 0 ? s.responses[s.responses.length - 1] : null;
      return {
        id: s._id.toString(),
        referenceId: s.referenceId,
        subject: s.subject,
        departmentName: s.department?.name || "Department",
        category: s.category,
        status: s.status,
        serviceName: s.serviceName || "",
        latestStaffResponse: latestResp?.message || s.staffResponse || "",
        latestStaffName: latestResp?.staffName || "",
        responseCount: s.responses.length,
        documents: (s.submittedDocuments || []).map((d) => ({
          documentName: d.documentName,
          status: d.status,
          rejectionReason: d.rejectionReason || "",
        })),
        lastActivityAt: s.lastActivityAt,
      };
    });
  }

  // 3. Owning user's active queue ticket (if any)
  let activeTicket = null;
  if (identity.authenticated && identity.role === "student") {
    const ticket = await Ticket.findOne({
      user: identity.userId,
      status: { $in: ["waiting", "serving", "hold", "no-show"] },
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "queue",
        populate: { path: "department", select: "name" },
      });

    if (ticket && ticket.queue) {
      const position = await calculatePosition(ticket._id);
      const queue = await Queue.findById(ticket.queue._id).select("averageServiceTime");
      activeTicket = {
        ticketNumber: ticket.ticketNumber,
        departmentName: ticket.queue.department?.name || "Department",
        status: ticket.status,
        position,
        estimatedWaitMinutes: Math.max(0, position - 1) * (queue?.averageServiceTime || 5),
      };
    }
  } else if (identity.role === "guest" && identity.userId !== "anonymous") {
    const ticket = await Ticket.findOne({
      guestToken: identity.userId,
      status: { $in: ["waiting", "serving", "hold"] },
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "queue",
        populate: { path: "department", select: "name" },
      });
    if (ticket && ticket.queue) {
      const position = await calculatePosition(ticket._id);
      activeTicket = {
        ticketNumber: ticket.ticketNumber,
        departmentName: ticket.queue.department?.name || "Department",
        status: ticket.status,
        position,
        estimatedWaitMinutes: Math.max(0, position - 1) * 5,
      };
    }
  }

  const routingSuggestion = message
    ? recommendDepartmentRouting({
        subject: "",
        description: message,
        category: "other",
        departments: deptDocs,
      })
    : null;

  return {
    authenticated: identity.authenticated,
    role: identity.role,
    departments,
    campusServices,
    studentRequests,
    activeTicket,
    routingSuggestion,
  };
};

/**
 * Grounded Node-side fallback when the Python FastAPI service is offline or times out.
 */
const buildOfflineFallback = (message, context) => {
  const q = message.toLowerCase();

  if (q.includes("request") || /cf-\d{4}-\d+/i.test(message)) {
    if (!context.authenticated) {
      return {
        response: "Please sign in to your KIET CampusFlow student account to view your service request status.",
        sources: [],
        actions: [{ label: "Sign In", route: "/login" }],
        options: [{ label: "Browse Campus Services", value: "list campus services" }],
      };
    }
    if (context.studentRequests.length === 0) {
      return {
        response: "You don't have any submitted service requests yet. You can submit one from Requests & Help.",
        sources: [{ type: "request", label: "My Service Requests" }],
        actions: [{ label: "Open Requests & Help", route: "/student", tab: "helpdesk" }],
        options: [{ label: "Browse Campus Services", value: "list campus services" }],
      };
    }
    const latest = context.studentRequests[0];
    return {
      response: `Your latest request ${latest.referenceId} (${latest.subject} — ${latest.departmentName}) is currently "${latest.status}".${
        latest.latestStaffResponse ? ` Latest staff note: "${latest.latestStaffResponse}"` : ""
      }`,
      sources: [{ type: "request", label: latest.referenceId }],
      actions: [{ label: "Track My Requests", route: "/student", tab: "helpdesk" }],
      options: [{ label: "Browse Campus Services", value: "list campus services" }],
    };
  }

  if (q.includes("ticket") || q.includes("queue")) {
    if (context.activeTicket) {
      const t = context.activeTicket;
      return {
        response: `Your active ticket #${t.ticketNumber} at ${t.departmentName} is "${t.status}" (Position #${t.position}, est. wait ~${t.estimatedWaitMinutes} min).`,
        sources: [{ type: "queue", label: `Ticket #${t.ticketNumber}` }],
        actions: [{ label: "Open Queue Overview", route: "/student", tab: "dashboard" }],
        options: [{ label: "My Service Requests", value: "status of my support request" }],
      };
    }
    return {
      response: "You don't have an active queue ticket right now. Browse Campus Services or Join Queue from your dashboard.",
      sources: [],
      actions: [{ label: "Join Queue", route: "/student", tab: "join" }],
      options: [{ label: "Browse Campus Services", value: "list campus services" }],
    };
  }

  const routing = context.routingSuggestion;
  if (routing && routing.recommended) {
    const rec = routing.recommended;
    const availStatus = rec.liveAvailability?.status || "not-updated";
    const availText =
      availStatus === "not-updated"
        ? "Availability not updated"
        : availStatus.replace(/-/g, " ");
    const altText =
      routing.alternatives?.length > 0
        ? ` Alternatives: ${routing.alternatives
            .slice(0, 2)
            .map((a) => (a.serviceName ? `${a.serviceName} (${a.departmentName})` : a.departmentName))
            .join(", ")}.`
        : "";
    return {
      response: `${
        rec.serviceName
          ? `**${rec.serviceName}** under **${rec.departmentName}**`
          : `**${rec.departmentName}**`
      } is the best match for your query. ${rec.explanation} Live status: **${availText}**.${altText}`,
      sources: [
        {
          type: "routing",
          label: rec.serviceName
            ? `${rec.serviceName} (${rec.departmentName})`
            : rec.departmentName,
        },
      ],
      actions: [
        { label: "Open Campus Services", route: "/student", tab: "services" },
        { label: "Submit Service Request", route: "/student", tab: "helpdesk" },
      ],
      options: [
        { label: "Browse Campus Services", value: "list campus services" },
        { label: "My Service Requests", value: "status of my support request" },
      ],
    };
  }

  const matchedService = context.campusServices.find(
    (s) =>
      q.includes(s.name.toLowerCase()) ||
      q.includes(s.departmentName.toLowerCase())
  );
  if (matchedService) {
    const avail = matchedService.liveAvailability.status.replace("-", " ");
    return {
      response: `${matchedService.name} is handled by ${matchedService.departmentName}. Live status: ${avail}.${
        matchedService.location ? ` Location: ${matchedService.location}.` : ""
      }`,
      sources: [{ type: "service", label: `${matchedService.name} (${matchedService.departmentName})` }],
      actions: [{ label: "Open Campus Services", route: "/student", tab: "services" }],
      options: [{ label: "My Service Requests", value: "status of my support request" }],
    };
  }

  const deptNames = context.departments.map((d) => d.name).join(", ");
  return {
    response: deptNames
      ? `KIET CampusFlow currently has these active departments: ${deptNames}. Open Campus Services to view required documents, live availability, and instructions.`
      : "I'm temporarily in offline fallback mode. Please use the Campus Services directory or Requests & Help tab on your dashboard.",
    sources: [{ type: "directory", label: "Campus Service Directory" }],
    actions: [{ label: "Browse Campus Services", route: "/student", tab: "services" }],
    options: [
      { label: "My Service Requests", value: "status of my support request" },
      { label: "My Queue Ticket", value: "my ticket status" },
    ],
  };
};

export const queryChatbot = async (req, res) => {
  try {
    const cleanMessage = sanitizeText(req.body?.message || "", 600);
    const reset = Boolean(req.body?.reset);
    const language = req.body?.language === "hi" ? "hi" : "en";

    if (!cleanMessage && !reset) {
      return res.status(400).json({ message: "Message is required" });
    }

    const identity = await resolveVerifiedIdentity(req);
    if (!checkRateLimit(identity.sessionKey)) {
      return res.status(429).json({
        response: "You've sent several messages quickly. Please wait a moment before asking again.",
        sources: [],
        actions: [],
        options: [],
      });
    }

    if (reset && !cleanMessage) {
      clearGeminiSession(identity.sessionKey);
      try {
        await fetch(PYTHON_AI_SERVICE_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: "",
            sessionKey: identity.sessionKey,
            role: identity.role,
            reset: true,
          }),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Ignore reset failure if AI service is sleeping
      }
      return res.json({
        response: "Conversation cleared.",
        sources: [],
        actions: [],
        options: [],
        escalated: false,
      });
    }

    const context = await buildSafeAssistantContext(identity, cleanMessage);

    // Primary AI Engine: Official Gemini API (fast, grounded in live MongoDB context, works on Render & local)
    if (isGeminiConfigured()) {
      const geminiResult = await answerCampusQueryWithGemini({
        message: cleanMessage,
        sessionKey: identity.sessionKey,
        context,
        language,
      });
      if (geminiResult) {
        return res.json(geminiResult);
      }
      // If Gemini timed out or failed, return instant grounded fallback instead of waiting 12s on sleeping Python service
      return res.json({ ...buildOfflineFallback(cleanMessage, context), escalated: false });
    }

    try {
      const response = await fetch(PYTHON_AI_SERVICE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: cleanMessage,
          userId: identity.userId,
          sessionKey: identity.sessionKey,
          role: identity.role,
          reset,
          context,
        }),
        signal: AbortSignal.timeout(CHATBOT_TIMEOUT_MS),
      });

      if (response.ok) {
        const data = await response.json();
        const answerText =
          typeof data?.answer === "string" && data.answer.trim()
            ? data.answer.trim()
            : typeof data?.response === "string" && data.response.trim()
              ? data.response.trim()
              : "";
        if (answerText) {
          const normalizedSources = Array.isArray(data.sources)
            ? data.sources
                .map((s) =>
                  typeof s === "string"
                    ? { type: "source", label: s }
                    : s && typeof s === "object" && s.label
                      ? { type: String(s.type || "source"), label: String(s.label) }
                      : null
                )
                .filter(Boolean)
            : [];
          return res.json({
            response: answerText,
            sources: normalizedSources,
            actions: Array.isArray(data.actions) ? data.actions : [],
            options: Array.isArray(data.options) ? data.options : [],
            escalated: Boolean(data.escalated),
          });
        }
      }
    } catch {
      // Fall through to grounded Node-side fallback
    }

    return res.json({ ...buildOfflineFallback(cleanMessage, context), escalated: false });
  } catch (error) {
    console.error("Chatbot Controller Error:", error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};

/**
 * POST /api/chatbot/flowbot-draft
 * Converts any natural spoken or typed student utterance into a clean, formal,
 * smart-routed service request draft powered by Gemini Helium (with safe deterministic fallback).
 */
export const draftFlowBotRequest = async (req, res) => {
  try {
    const cleanText = sanitizeText(req.body?.text || req.body?.message || "", 600);
    const language = req.body?.language === "hi" ? "hi" : "en";
    if (!cleanText) {
      return res.status(400).json({ message: "Request description text is required" });
    }

    const identity = await resolveVerifiedIdentity(req);
    if (!checkRateLimit(identity.sessionKey)) {
      return res.status(429).json({
        message: "Too many requests. Please wait a moment before trying again.",
      });
    }

    const context = await buildSafeAssistantContext(identity, cleanText);
    const draft = await draftServiceRequestWithGemini({
      rawText: cleanText,
      routingResult: context.routingSuggestion,
      departments: context.departments,
      campusServices: context.campusServices,
      language,
    });

    return res.json(draft);
  } catch (error) {
    console.error("FlowBot Draft Error:", error.message);
    return res.status(500).json({ message: "Failed to draft service request" });
  }
};

/**
 * POST /api/chatbot/speak
 * Synthesizes expressive human-like speech via Gemini 3.8 Flash-Lite TTS.
 * Returns { usedGemini: true, audioBase64, mimeType, voice } or { usedGemini: false } for browser fallback.
 */
export const speakFlowBotText = async (req, res) => {
  try {
    const cleanText = sanitizeText(req.body?.text || "", 420);
    if (!cleanText) {
      return res.status(400).json({ message: "Text is required" });
    }

    const identity = await resolveVerifiedIdentity(req);
    if (!checkRateLimit(identity.sessionKey)) {
      return res.status(429).json({ usedGemini: false, message: "Too many voice requests" });
    }

    const language = req.body?.language === "hi" ? "hi" : "en";
    const voice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";

    const audio = await synthesizeFlowBotSpeech({
      text: cleanText,
      language,
      voice,
    });

    if (!audio) {
      return res.json({ usedGemini: false });
    }

    return res.json(audio);
  } catch (error) {
    console.error("FlowBot Speak Error:", error.message);
    return res.json({ usedGemini: false });
  }
};

/**
 * POST /api/chatbot/agent-execute
 * KIET FlowBot 4.0 Autonomous Campus Agent:
 * Plans & executes verified end-to-end campus actions (submit request, join queue,
 * hold/cancel ticket, call next, update availability, navigate, toggle theme).
 * Falls back cleanly to grounded Gemini Q&A when the user is just asking a question.
 */
export const agentExecuteFlowBot = async (req, res) => {
  try {
    const cleanMessage = sanitizeText(req.body?.message || "", 600);
    const language = req.body?.language === "hi" ? "hi" : "en";
    const includeAudio = Boolean(req.body?.includeAudio);
    const voice = typeof req.body?.voice === "string" ? req.body.voice : "Kore";
    const confirmed = Boolean(req.body?.confirmed);
    const pendingPlan =
      req.body?.pendingPlan && typeof req.body.pendingPlan === "object"
        ? req.body.pendingPlan
        : null;

    if (!cleanMessage && !pendingPlan) {
      return res.status(400).json({ message: "Message is required" });
    }

    const identity = await resolveVerifiedIdentity(req);
    if (!checkRateLimit(identity.sessionKey)) {
      return res.status(429).json({
        response: "You're sending commands too quickly. Please wait a moment.",
        steps: [],
      });
    }

    const attachOptionalAudio = async (payload) => {
      if (!includeAudio || !payload?.response) return payload;
      const audio = await synthesizeFlowBotSpeech({
        text: payload.response,
        language,
        voice,
      });
      if (audio?.audioBase64) {
        return { ...payload, audioBase64: audio.audioBase64, audioMimeType: audio.mimeType };
      }
      return payload;
    };

    // If user confirmed a pending destructive action (e.g. cancel_queue), execute directly
    if (confirmed && pendingPlan) {
      const confirmedResult = await executePlannedAgentAction({
        plan: pendingPlan,
        identity,
        confirmed: true,
        language,
      });
      if (confirmedResult?.handled) {
        return res.json(await attachOptionalAudio(confirmedResult));
      }
    }

    const context = await buildSafeAssistantContext(identity, cleanMessage);

    // 1. Plan autonomous tool action with Gemini
    const plan = await planAgentAction({
      message: cleanMessage,
      identity,
      context,
      language,
    });

    if (plan && plan.action && plan.action !== "none") {
      const execResult = await executePlannedAgentAction({
        plan,
        identity,
        confirmed: false,
        language,
      });
      if (execResult?.handled) {
        return res.json(await attachOptionalAudio(execResult));
      }
    }

    // 2. Otherwise answer as a grounded CampusFlow Q&A query
    if (isGeminiConfigured()) {
      const geminiResult = await answerCampusQueryWithGemini({
        message: cleanMessage,
        sessionKey: identity.sessionKey,
        context,
        language,
      });
      if (geminiResult) {
        return res.json(
          await attachOptionalAudio({ ...geminiResult, handled: false, executed: false })
        );
      }
    }

    return res.json(
      await attachOptionalAudio({
        ...buildOfflineFallback(cleanMessage, context),
        escalated: false,
        handled: false,
        executed: false,
      })
    );
  } catch (error) {
    console.error("FlowBot Agent Execute Error:", error.message);
    return res.status(500).json({ message: "Unable to execute FlowBot command right now" });
  }
};
