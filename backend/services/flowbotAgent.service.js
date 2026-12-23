import { GoogleGenAI } from "@google/genai";
import Department from "../models/Department.js";
import Queue from "../models/Queue.js";
import Ticket from "../models/Ticket.js";
import SupportRequest from "../models/SupportRequest.js";
import User from "../models/User.js";
import { io } from "../server.js";
import {
  ALLOWED_CATEGORIES,
  ALLOWED_STATUSES,
  generateRequestReferenceId,
  sanitizeText,
  serializeSupportRequest,
} from "../utils/supportUtils.js";
import { calculatePosition } from "../utils/queueUtils.js";
import { resolveEffectiveAvailability } from "../utils/availabilityUtils.js";
import { getDemoScopeFilter } from "../utils/demoMode.js";

const AGENT_MODEL =
  process.env.GEMINI_MODEL && process.env.GEMINI_MODEL !== "gemini-helium"
    ? process.env.GEMINI_MODEL
    : "gemini-3.1-flash-lite";
const AGENT_TIMEOUT_MS = 9000;

let cachedClient = null;
let cachedKey = null;

function getAgentClient() {
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

function withTimeout(promise, ms = AGENT_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`Agent planner timed out after ${ms}ms`)), ms)
    ),
  ]);
}

function safeParseJson(text) {
  if (!text || typeof text !== "string") return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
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
 * Uses Gemini structured output to decide whether the user wants KIET FlowBot
 * to AUTONOMOUSLY EXECUTE a website action (and extracts exact tool arguments).
 */
export async function planAgentAction({
  message,
  identity,
  context,
  language = "en",
}) {
  const client = getAgentClient();
  if (!client) return { action: "none" };

  const role = identity.role || "guest";
  const depts = (context.departments || []).map((d) => ({
    id: d.id,
    name: d.name,
  }));
  const services = (context.campusServices || []).slice(0, 25).map((s) => ({
    id: s.id,
    name: s.name,
    departmentId: s.departmentId,
    departmentName: s.departmentName,
    supportCategory: s.supportCategory || "other",
  }));

  const allowedToolsByRole = {
    student: [
      "submit_service_request (student wants to apply/submit/create/request a campus service like bonafide certificate, fee receipt, marksheet correction, library membership, etc.)",
      "join_queue (student wants to join a department queue right now)",
      "toggle_queue_hold (student wants to step away / hold or resume their active queue ticket)",
      "cancel_queue (student wants to leave / cancel their active queue ticket)",
      "navigate_ui (navigate to a tab/page, campus map, live display, verify slip CF-..., toggle dark/light theme, start tour/autopilot/xray)",
      "none (user is ONLY asking an informational question like 'what is my status', 'what documents do I need', 'list services')",
    ],
    staff: [
      "call_next_ticket (staff wants to call the next student in their department queue)",
      "toggle_queue_pause (staff wants to pause or resume their department queue)",
      "update_service_availability (staff wants to change a service's live status to available/busy/limited-capacity/temporarily-unavailable/closed)",
      "update_support_request (staff wants to reply to or update the status of a specific CF-... support request)",
      "navigate_ui (navigate to staff tabs, display board, campus map, toggle theme, start tour/xray)",
      "none (user is ONLY asking a question)",
    ],
    admin: [
      "update_service_availability (admin wants to update a service's live status)",
      "update_support_request (admin wants to reply to or update a CF-... request)",
      "navigate_ui (navigate to admin tabs like intelligence/services/audit, display board, campus map, toggle theme, start tour/xray)",
      "none (user is ONLY asking a question)",
    ],
    guest: [
      "navigate_ui (navigate to /campus-map, /display, /verify/CF-..., /login, toggle theme, start tour/xray)",
      "none (user is asking a question)",
    ],
  };

  const prompt = [
    "You are KIET FlowBot Autonomous Agent Planner for KIET CampusFlow.",
    `User role: ${role} (authenticated: ${Boolean(identity.authenticated)}).`,
    `Preferred reply language: ${language === "hi" ? "Hindi/Hinglish" : "English"}.`,
    `User utterance: ${JSON.stringify(sanitizeText(message, 500))}`,
    `Active Departments: ${JSON.stringify(depts)}`,
    `Active Services: ${JSON.stringify(services)}`,
    `User Active Queue Ticket: ${JSON.stringify(context.activeTicket || null)}`,
    `User Recent Requests: ${JSON.stringify((context.studentRequests || []).slice(0, 4))}`,
    "",
    "Allowed actions for this role:",
    ...(allowedToolsByRole[role] || allowedToolsByRole.guest).map((t) => `- ${t}`),
    "",
    "Strict rules:",
    "1. Choose `submit_service_request` ONLY when a student expresses intent to apply/request/file/create a campus service (e.g. 'apply for bonafide certificate', 'I need a fee receipt', 'fix my marksheet name'). Always write `subject` (concise 4-9 words) and `description` (formal 2-3 sentence university request starting with 'Respected Sir/Madam,') in clean formal English. Pick `departmentId` and `serviceId` strictly from the provided lists.",
    "2. Choose `join_queue` when a student explicitly asks to join a department's queue (pick `departmentId` from Active Departments).",
    "3. Choose `navigate_ui` for UI navigation, theme changes (`theme: 'dark' | 'light'`), QR slip verification (`verifyRefId: 'CF-...'`), Campus Map (`route: '/campus-map'` or `tab: 'map'`), Live TV Board (`route: '/display'`), or Tour/Auto-Demo/X-Ray (`uiMode: 'tour' | 'autopilot' | 'xray'`).",
    "4. Choose `none` if the user is merely asking a question about status, timings, documents, or general info.",
  ].join("\n");

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model: AGENT_MODEL,
        input: prompt,
        store: false,
        generation_config: { thinking_level: "minimal" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              action: {
                type: "string",
                enum: [
                  "submit_service_request",
                  "join_queue",
                  "toggle_queue_hold",
                  "cancel_queue",
                  "call_next_ticket",
                  "toggle_queue_pause",
                  "update_service_availability",
                  "update_support_request",
                  "navigate_ui",
                  "none",
                ],
              },
              departmentId: { type: "string" },
              serviceId: { type: "string" },
              category: { type: "string" },
              subject: { type: "string" },
              description: { type: "string" },
              referenceId: { type: "string" },
              status: { type: "string" },
              staffReply: { type: "string" },
              availabilityStatus: { type: "string" },
              operationalNote: { type: "string" },
              pauseQueue: { type: "boolean" },
              route: { type: "string" },
              tab: { type: "string" },
              theme: { type: "string" },
              uiMode: { type: "string" },
              verifyRefId: { type: "string" },
            },
            required: ["action"],
          },
        },
      })
    );

    const parsed = safeParseJson(interaction?.output_text);
    return parsed && parsed.action ? parsed : { action: "none" };
  } catch (err) {
    console.warn("FlowBot agent planner fallback:", err?.message || "failed");
    return { action: "none" };
  }
}

/**
 * Executes a verified, RBAC-protected autonomous action in MongoDB + Socket.IO.
 */
export async function executePlannedAgentAction({
  plan,
  identity,
  confirmed = false,
  language = "en",
}) {
  const action = plan?.action || "none";
  if (action === "none") return { handled: false };

  const isHi = language === "hi";
  const demoFilter = getDemoScopeFilter(Boolean(identity.isDemo));

  // 1. UI NAVIGATION / THEME / TOUR / VERIFY (All roles)
  if (action === "navigate_ui") {
    const steps = [];
    const uiEffect = {};

    if (plan.theme === "dark" || plan.theme === "light") {
      uiEffect.theme = plan.theme;
      steps.push(`Switched CampusFlow theme to ${plan.theme} mode`);
    }
    if (plan.uiMode && ["tour", "autopilot", "xray"].includes(plan.uiMode)) {
      uiEffect.uiMode = plan.uiMode;
      steps.push(`Launched FlowBot ${plan.uiMode} mode`);
    }
    if (plan.verifyRefId) {
      const ref = sanitizeText(plan.verifyRefId, 40).toUpperCase();
      uiEffect.route = `/verify/${encodeURIComponent(ref)}`;
      steps.push(`Opened Official QR Verification Slip for ${ref}`);
    } else if (plan.route || plan.tab) {
      uiEffect.route = plan.route || "";
      uiEffect.tab = plan.tab || "";
      steps.push(`Navigated to ${plan.tab || plan.route}`);
    }

    if (steps.length === 0) return { handled: false };

    return {
      handled: true,
      executed: true,
      action,
      steps,
      uiEffect,
      response: isHi
        ? `Ho gaya! Maine ${steps.join(" aur ")} kar diya hai.`
        : `Done! ${steps.join(" and ")}.`,
    };
  }

  // All database mutations require verified JWT authentication
  if (!identity.authenticated) {
    return {
      handled: true,
      executed: false,
      action,
      steps: ["Authentication required"],
      uiEffect: { route: "/login" },
      response: isHi
        ? "Is action ko karne ke liye kripya apne KIET CampusFlow account mein sign in karein."
        : "Please sign in to your KIET CampusFlow account so I can perform that action for you.",
    };
  }

  // 2. STUDENT: AUTONOMOUS SUBMIT SERVICE REQUEST END-TO-END
  if (action === "submit_service_request") {
    if (identity.role !== "student") {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["Student account required"],
        response: "Only student accounts can submit new campus service requests.",
      };
    }

    const departments = await Department.find({ isActive: true, ...demoFilter });
    let department = departments.find((d) => d._id.toString() === plan.departmentId);
    let linkedService = null;

    if (department && plan.serviceId) {
      linkedService = department.services?.id(plan.serviceId) || null;
    }
    if (!department && plan.serviceId) {
      for (const d of departments) {
        const s = d.services?.id(plan.serviceId);
        if (s && s.isActive !== false) {
          department = d;
          linkedService = s;
          break;
        }
      }
    }
    if (!department) {
      department = departments[0] || null;
    }
    if (!department) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["No active departments available"],
        response: "No active departments are currently open for digital service requests.",
      };
    }

    const category = ALLOWED_CATEGORIES.includes(plan.category)
      ? plan.category
      : linkedService?.supportCategory || "other";
    const subject =
      sanitizeText(plan.subject || "", 120) ||
      (linkedService ? `Request for ${linkedService.name}` : "Campus Service Request");
    const description =
      sanitizeText(plan.description || "", 2000) ||
      `Respected Sir/Madam,\n\nI would like to formally submit a request regarding ${subject} through ${department.name}. Kindly process my application and inform me of any required next steps.\n\nThank you.`;

    const studentUser = await User.findById(identity.userId).select("fullName");
    const studentName = studentUser?.fullName || "Student";
    const referenceId = await generateRequestReferenceId();
    const now = new Date();

    const request = await SupportRequest.create({
      referenceId,
      student: identity.userId,
      department: department._id,
      serviceId: linkedService?._id || null,
      serviceName: linkedService?.name || "",
      category,
      subject,
      description,
      status: "open",
      isDemo: Boolean(identity.isDemo),
      lastActivityAt: now,
      activityHistory: [
        {
          type: "created",
          actor: identity.userId,
          actorName: studentName,
          actorRole: "student",
          fromStatus: null,
          toStatus: "open",
          message: "Service request submitted via KIET FlowBot Autonomous Agent",
          createdAt: now,
        },
      ],
    });

    const populated = await SupportRequest.findById(request._id)
      .populate("student", "fullName email")
      .populate("department", "name description");
    const serialized = serializeSupportRequest(populated);

    io.to(`support_dept_${department._id}`).emit("new_support_request", {
      request: serialized,
    });
    io.to("admin_room").emit("new_support_request", {
      request: serialized,
    });

    const reqDocs = (linkedService?.documentRequirements || [])
      .filter((d) => d.mandatory !== false)
      .map((d) => d.name);

    const steps = [
      `Identified ${department.name}${linkedService ? ` → ${linkedService.name}` : ""}`,
      `Drafted formal request: "${subject}"`,
      `Submitted directly to MongoDB · Ref ${referenceId}`,
      `Notified ${department.name} staff in real time`,
    ];

    const docHint =
      reqDocs.length > 0
        ? ` Note: You can upload mandatory document(s) (${reqDocs.slice(0, 3).join(", ")}) inside ${referenceId} anytime.`
        : "";

    return {
      handled: true,
      executed: true,
      action,
      steps,
      createdRequest: serialized,
      sync: ["requests"],
      uiEffect: { route: "/student", tab: "helpdesk" },
      sources: [{ type: "request", label: referenceId }],
      actions: [
        { label: `Open ${referenceId}`, route: "/student", tab: "helpdesk" },
        { label: "Verify QR Slip", route: `/verify/${referenceId}` },
      ],
      response: isHi
        ? `Ho gaya! Maine aapki **${linkedService?.name || subject}** ki request **${department.name}** mein submit kar di hai. Aapka Reference ID **${referenceId}** hai.${docHint}`
        : `Done! I've submitted your **${linkedService?.name || subject}** request to **${department.name}** for you. Your official Reference ID is **${referenceId}**.${docHint}`,
    };
  }

  // 3. STUDENT: AUTONOMOUS JOIN QUEUE
  if (action === "join_queue") {
    if (identity.role !== "student") {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["Student account required"],
        response: "Only student accounts can join a campus queue.",
      };
    }

    const existing = await Ticket.findOne({
      user: identity.userId,
      status: { $in: ["waiting", "serving", "hold"] },
    }).populate({ path: "queue", populate: { path: "department", select: "name" } });

    if (existing) {
      return {
        handled: true,
        executed: false,
        action,
        steps: [`Already in queue (#${existing.ticketNumber})`],
        uiEffect: { route: "/student", tab: "dashboard" },
        response: `You already have an active ticket **#${existing.ticketNumber}** at **${existing.queue?.department?.name || "your department"}**. I've opened your live Queue Pass!`,
      };
    }

    const department = await Department.findOne({
      _id: plan.departmentId,
      isActive: true,
      ...demoFilter,
    });
    if (!department) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["Department not found"],
        uiEffect: { route: "/student", tab: "join" },
        response: "Please tell me which KIET department queue you'd like to join (for example: Accounts and Finance, Examination Department, or Academic Administration).",
      };
    }

    let queue = await Queue.findOne({ department: department._id });
    if (!queue) {
      queue = await Queue.create({
        department: department._id,
        isOpen: true,
        isDemo: Boolean(identity.isDemo),
      });
    }
    if (!queue.isOpen) {
      return {
        handled: true,
        executed: false,
        action,
        steps: [`${department.name} queue is currently closed`],
        response: `The **${department.name}** queue is currently closed. Would you like me to submit a digital service request instead?`,
      };
    }

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCount = await Ticket.countDocuments({
      queue: queue._id,
      createdAt: { $gte: todayStart },
    });
    const prefix = department.name.charAt(0).toUpperCase() || "Q";
    const ticketNumber = `${prefix}${String(todayCount + 1).padStart(3, "0")}`;

    const ticket = await Ticket.create({
      ticketNumber,
      queue: queue._id,
      user: identity.userId,
      source: "app",
      status: "waiting",
      serviceName: "General",
      serviceDuration: queue.averageServiceTime || 5,
      isDemo: Boolean(identity.isDemo),
    });

    const position = await calculatePosition(ticket._id);
    const estWait = Math.max(0, position - 1) * (queue.averageServiceTime || 5);

    io.to(`department_${department._id}`).emit("ticket_joined", {
      ticketId: ticket._id,
      ticketNumber,
      departmentId: department._id,
    });

    return {
      handled: true,
      executed: true,
      action,
      steps: [
        `Verified ${department.name} queue is open`,
        `Issued digital token #${ticketNumber}`,
        `Queue position #${position} · Est. wait ~${estWait} min`,
      ],
      sync: ["queue"],
      uiEffect: { route: "/student", tab: "dashboard" },
      response: isHi
        ? `Ho gaya! Maine aapko **${department.name}** queue mein join kara diya hai. Aapka token **#${ticketNumber}** hai (Position #${position}, lagbhag ${estWait} min wait).`
        : `You're in! I've joined the **${department.name}** queue for you. Your digital token is **#${ticketNumber}** (Position #${position}, est. wait ~${estWait} min).`,
    };
  }

  // 4. STUDENT: HOLD / RESUME ACTIVE QUEUE TICKET
  if (action === "toggle_queue_hold") {
    if (identity.role !== "student") {
      return { handled: true, executed: false, action, steps: ["Students only"], response: "Only students can hold or resume a queue ticket." };
    }
    const ticket = await Ticket.findOne({
      user: identity.userId,
      status: { $in: ["waiting", "hold"] },
    }).populate("queue");
    if (!ticket) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["No waiting/held ticket found"],
        response: "You don't have an active waiting or held queue ticket right now.",
      };
    }

    const nextStatus = ticket.status === "hold" ? "waiting" : "hold";
    ticket.status = nextStatus;
    ticket.holdAt = nextStatus === "hold" ? new Date() : null;
    await ticket.save();

    if (ticket.queue?.department) {
      io.to(`department_${ticket.queue.department}`).emit("ticket_hold_toggled", {
        ticketId: ticket._id,
        status: nextStatus,
      });
    }

    return {
      handled: true,
      executed: true,
      action,
      steps: [
        `Located token #${ticket.ticketNumber}`,
        nextStatus === "hold" ? "Placed ticket on hold (Step Away)" : "Resumed ticket back into active queue",
      ],
      sync: ["queue"],
      uiEffect: { route: "/student", tab: "dashboard" },
      response:
        nextStatus === "hold"
          ? `Done! Token **#${ticket.ticketNumber}** is now **On Hold** so you can step away safely.`
          : `Welcome back! Token **#${ticket.ticketNumber}** is **active in the queue** again.`,
    };
  }

  // 5. STUDENT: CANCEL QUEUE (CONFIRM-FIRST SAFETY!)
  if (action === "cancel_queue") {
    if (identity.role !== "student") {
      return { handled: true, executed: false, action, steps: ["Students only"], response: "Only students can cancel their queue ticket." };
    }
    const ticket = await Ticket.findOne({
      user: identity.userId,
      status: { $in: ["waiting", "hold"] },
    }).populate({ path: "queue", populate: { path: "department", select: "name" } });

    if (!ticket) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["No active ticket to cancel"],
        response: "You don't have an active queue ticket to cancel right now.",
      };
    }

    if (!confirmed) {
      return {
        handled: true,
        executed: false,
        requiresConfirmation: true,
        pendingPlan: plan,
        action,
        steps: [`Found active token #${ticket.ticketNumber} — awaiting your confirmation`],
        response: `Are you sure you want me to cancel your queue ticket **#${ticket.ticketNumber}** at **${ticket.queue?.department?.name || "your department"}**? Click **Confirm** or say **"Yes, confirm"**.`,
      };
    }

    const deptId = ticket.queue?.department?._id;
    const tokenNo = ticket.ticketNumber;
    await Ticket.deleteOne({ _id: ticket._id });
    if (deptId) {
      io.to(`department_${deptId}`).emit("ticket_cancelled", { ticketId: ticket._id });
    }

    return {
      handled: true,
      executed: true,
      action,
      steps: [`Cancelled token #${tokenNo}`, "Updated live department queue"],
      sync: ["queue"],
      uiEffect: { route: "/student", tab: "dashboard" },
      response: `Done — your queue ticket **#${tokenNo}** has been cancelled.`,
    };
  }

  // 6. STAFF: CALL NEXT TICKET
  if (action === "call_next_ticket") {
    if (identity.role !== "staff") {
      return { handled: true, executed: false, action, steps: ["Staff role required"], response: "Only department staff can call the next ticket." };
    }
    const staffUser = await User.findById(identity.userId).select("department fullName");
    if (!staffUser?.department) {
      return { handled: true, executed: false, action, steps: ["No department assigned"], response: "Your staff account is not assigned to a department." };
    }
    const queue = await Queue.findOne({ department: staffUser.department });
    if (!queue) {
      return { handled: true, executed: false, action, steps: ["Queue not initialized"], response: "No active queue found for your department." };
    }
    const nextTicket = await Ticket.findOne({
      queue: queue._id,
      status: "waiting",
    }).sort({ priority: -1, createdAt: 1 });

    if (!nextTicket) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["No students waiting in queue"],
        response: "There are currently no students waiting in your department queue.",
      };
    }

    nextTicket.status = "serving";
    nextTicket.servedBy = staffUser._id;
    nextTicket.calledAt = new Date();
    await nextTicket.save();

    queue.currentTicket = nextTicket._id;
    await queue.save();

    io.to(`department_${staffUser.department}`).emit("ticket_called", {
      ticketId: nextTicket._id,
      ticketNumber: nextTicket.ticketNumber,
      departmentId: staffUser.department,
    });
    if (nextTicket.user) {
      io.to(`user_${nextTicket.user}`).emit("ticket_called", {
        ticketId: nextTicket._id,
        ticketNumber: nextTicket.ticketNumber,
      });
    }

    return {
      handled: true,
      executed: true,
      action,
      steps: [
        `Selected highest-priority waiting ticket #${nextTicket.ticketNumber}`,
        "Updated counter status to Serving",
        "Notified student & Live TV Board via Socket.IO",
      ],
      sync: ["staff_queue"],
      uiEffect: { route: "/staff", tab: "overview" },
      response: `Called token **#${nextTicket.ticketNumber}** to your counter and notified the student live!`,
    };
  }

  // 7. STAFF: PAUSE / RESUME QUEUE
  if (action === "toggle_queue_pause") {
    if (identity.role !== "staff") {
      return { handled: true, executed: false, action, steps: ["Staff role required"], response: "Only department staff can pause or resume a queue." };
    }
    const staffUser = await User.findById(identity.userId).select("department");
    if (!staffUser?.department) {
      return { handled: true, executed: false, action, steps: ["No department assigned"], response: "Your staff account is not assigned to a department." };
    }
    const queue = await Queue.findOne({ department: staffUser.department });
    if (!queue) {
      return { handled: true, executed: false, action, steps: ["Queue not found"], response: "No queue found for your department." };
    }

    const nextPaused =
      typeof plan.pauseQueue === "boolean" ? plan.pauseQueue : !queue.isPaused;
    queue.isPaused = nextPaused;
    await queue.save();

    io.to(`department_${staffUser.department}`).emit("queue_pause_toggled", {
      isPaused: queue.isPaused,
      pauseMessage: queue.pauseMessage,
    });

    return {
      handled: true,
      executed: true,
      action,
      steps: [nextPaused ? "Paused department queue" : "Resumed department queue", "Broadcast live status to students"],
      sync: ["staff_queue"],
      uiEffect: { route: "/staff", tab: "overview" },
      response: nextPaused
        ? "Your department queue is now **Paused** and students have been notified."
        : "Your department queue has been **Resumed** and is live again!",
    };
  }

  // 8. STAFF / ADMIN: UPDATE SERVICE LIVE AVAILABILITY
  if (action === "update_service_availability") {
    if (!["staff", "admin"].includes(identity.role)) {
      return { handled: true, executed: false, action, steps: ["Staff or Admin required"], response: "Only authorized staff or administrators can change service availability." };
    }
    const validStatuses = new Set([
      "available",
      "busy",
      "limited-capacity",
      "temporarily-unavailable",
      "closed",
    ]);
    const nextAvail = validStatuses.has(plan.availabilityStatus)
      ? plan.availabilityStatus
      : "busy";

    const deptQuery = { "services._id": plan.serviceId };
    if (identity.role === "staff") {
      const staffUser = await User.findById(identity.userId).select("department");
      if (!staffUser?.department) {
        return { handled: true, executed: false, action, steps: ["No department assigned"], response: "Your staff account has no assigned department." };
      }
      deptQuery._id = staffUser.department;
    }

    const department = await Department.findOne(deptQuery);
    if (!department) {
      return {
        handled: true,
        executed: false,
        action,
        steps: ["Service not found in your authorized department"],
        response: "I couldn't find that service in your authorized department.",
      };
    }
    const service = department.services.id(plan.serviceId);
    if (!service) {
      return { handled: true, executed: false, action, steps: ["Service not found"], response: "Service not found." };
    }

    const prevStatus = service.availabilityStatus || "not-updated";
    service.availabilityStatus = nextAvail;
    if (plan.operationalNote) {
      service.operationalNote = sanitizeText(plan.operationalNote, 300);
    }
    service.availabilityUpdatedAt = new Date();
    service.availabilityUpdatedBy = identity.userId;
    service.availabilityHistory = service.availabilityHistory || [];
    service.availabilityHistory.push({
      previousStatus: prevStatus,
      newStatus: nextAvail,
      note: service.operationalNote || "Updated via KIET FlowBot Agent",
      changedBy: identity.userId,
      changedAt: new Date(),
    });
    await department.save();

    const liveAvailability = resolveEffectiveAvailability(service);
    io.to("services_directory").emit("service_availability_updated", {
      serviceId: service._id.toString(),
      serviceName: service.name,
      departmentId: department._id.toString(),
      departmentName: department.name,
      liveAvailability,
    });

    return {
      handled: true,
      executed: true,
      action,
      steps: [
        `Updated ${service.name} (${department.name})`,
        `Live status set to "${nextAvail.replace(/-/g, " ")}"`,
        "Broadcast to Campus Services & Live TV Board",
      ],
      sync: ["services"],
      uiEffect: { route: identity.role === "admin" ? "/admin" : "/staff", tab: "services" },
      response: `Done! **${service.name}** is now marked **${nextAvail.replace(/-/g, " ")}** across CampusFlow.`,
    };
  }

  // 9. STAFF / ADMIN: UPDATE & REPLY TO SUPPORT REQUEST
  if (action === "update_support_request") {
    if (!["staff", "admin"].includes(identity.role)) {
      return { handled: true, executed: false, action, steps: ["Staff or Admin required"], response: "Only staff or admins can update support requests." };
    }
    const refId = sanitizeText(plan.referenceId || "", 40).toUpperCase();
    if (!refId) {
      return { handled: true, executed: false, action, steps: ["Missing reference ID"], response: "Please mention the request reference ID (like CF-2026-900001) so I know which request to update." };
    }

    const request = await SupportRequest.findOne({ referenceId: refId });
    if (!request) {
      return { handled: true, executed: false, action, steps: [`${refId} not found`], response: `I couldn't find a support request with ID **${refId}**.` };
    }

    if (identity.role === "staff") {
      const staffUser = await User.findById(identity.userId).select("department fullName");
      if (!staffUser?.department || request.department.toString() !== staffUser.department.toString()) {
        return {
          handled: true,
          executed: false,
          action,
          steps: ["Department authorization denied"],
          response: `You are not authorized to update **${refId}** because it belongs to another department.`,
        };
      }
    }

    const actor = await User.findById(identity.userId).select("fullName");
    const actorName = actor?.fullName || "Department Staff";
    const nextStatus = ALLOWED_STATUSES.includes(plan.status) ? plan.status : request.status;
    const replyMsg = sanitizeText(plan.staffReply || "", 1500);

    const prevStatus = request.status;
    request.status = nextStatus;
    if (replyMsg) {
      request.staffResponse = replyMsg;
      request.responses.push({
        staff: identity.userId,
        staffName: actorName,
        message: replyMsg,
        statusAtResponse: nextStatus,
        createdAt: new Date(),
      });
    }
    request.activityHistory.push({
      type: replyMsg ? "response_added" : "status_changed",
      actor: identity.userId,
      actorName,
      actorRole: identity.role,
      fromStatus: prevStatus,
      toStatus: nextStatus,
      message: replyMsg || `Status updated to ${nextStatus}`,
      createdAt: new Date(),
    });
    request.respondedAt = new Date();
    request.lastActivityAt = new Date();
    if (nextStatus === "resolved" || nextStatus === "closed") {
      request.resolvedBy = identity.userId;
    }
    await request.save();

    io.to(`user_${request.student}`).emit("support_request_updated", {
      requestId: request._id,
      referenceId: request.referenceId,
      status: request.status,
      updatedAt: request.lastActivityAt,
    });

    return {
      handled: true,
      executed: true,
      action,
      steps: [
        `Verified department access for ${refId}`,
        `Updated status to "${nextStatus}"`,
        replyMsg ? "Posted staff response & notified student live" : "Notified student via Socket.IO",
      ],
      sync: ["staff_requests"],
      uiEffect: { route: "/staff", tab: "helpdesk" },
      response: `Done! Request **${refId}** has been updated to **${nextStatus}** and the student has been notified.`,
    };
  }

  return { handled: false };
}
