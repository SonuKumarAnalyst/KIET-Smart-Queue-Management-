/**
 * KIET FlowBot — Intent Engine, Agentic Co-Pilot Helpers & X-Ray Element Knowledge
 */

export function detectFlowBotIntent(rawText, pathname = "/") {
  const text = String(rawText || "").trim();
  const lower = text.toLowerCase();
  if (!lower) return null;

  // 1. Presentation Auto-Pilot / Showcase
  if (
    /\b(auto[\s-]?demo|auto[\s-]?pilot|showcase|presentation mode|run demo)\b/.test(
      lower
    )
  ) {
    return { type: "autopilot" };
  }

  // 2. Guided Tour
  if (
    /\b(walk me through|guided tour|start tour|take a tour|show me around|tour this page)\b/.test(
      lower
    )
  ) {
    return { type: "tour" };
  }

  // 3. X-Ray Inspector Mode
  if (
    /\b(x-?ray|point and ask|inspect|click to explain|scanner mode)\b/.test(lower)
  ) {
    return { type: "xray" };
  }

  // 3a. Instant Theme Switch (< 50ms local fast-path)
  if (/\b(dark mode|dark theme|switch to dark|enable dark)\b/.test(lower)) {
    return { type: "theme", theme: "dark", label: "Dark Mode" };
  }
  if (/\b(light mode|light theme|switch to light|enable light)\b/.test(lower)) {
    return { type: "theme", theme: "light", label: "Light Mode" };
  }

  // 3b. Voice QR Verification ("verify CF-2026-900001")
  const verifyMatch = text.match(/\b(CF-[A-Z0-9-]+)\b/i);
  if (verifyMatch && /\b(verify|slip|certificate|qr|check|authenticate)\b/.test(lower)) {
    const refId = verifyMatch[1].toUpperCase();
    return {
      type: "route",
      route: `/verify/${encodeURIComponent(refId)}`,
      label: `Official QR Verification Slip for ${refId}`,
    };
  }

  // 3c. Voice Live TV Display Board
  if (/\b(tv board|live display|waiting hall|display board|kiosk)\b/.test(lower)) {
    return {
      type: "route",
      route: "/display",
      label: "Live Campus Waiting-Hall TV Board",
    };
  }

  // 3d. Voice Interactive Campus Map & Least Crowded Office
  if (
    /\b(campus map|crowd map|least crowded|quietest|shortest queue|where is)\b/.test(
      lower
    )
  ) {
    if (pathname.startsWith("/student")) {
      return {
        type: "navigate",
        event: "campusflow-navigate",
        tab: "map",
        label: "Interactive KIET Live Campus Map",
      };
    }
    return {
      type: "route",
      route: "/campus-map",
      label: "Interactive KIET Live Campus Map",
    };
  }

  // 4. Direct Workspace Navigation (role-aware)
  const role = pathname.startsWith("/staff")
    ? "staff"
    : pathname.startsWith("/admin")
      ? "admin"
      : pathname.startsWith("/student")
        ? "student"
        : "public";

  if (/\b(open|go to|show|take me to|switch to|view)\b/.test(lower)) {
    if (/\b(service intelligence|intelligence|forecast|bottleneck)\b/.test(lower)) {
      if (role === "staff") {
        return {
          type: "navigate",
          event: "campusflow-staff-navigate",
          tab: "intelligence",
          label: "Department Service Intelligence",
        };
      }
      if (role === "admin") {
        return {
          type: "navigate",
          event: "campusflow-admin-navigate",
          tab: "intelligence",
          label: "Service Intelligence & Forecasting",
        };
      }
    }

    if (/\b(campus services|service directory|services)\b/.test(lower)) {
      if (role === "student") {
        return {
          type: "navigate",
          event: "campusflow-navigate",
          tab: "services",
          label: "Campus Services Directory",
        };
      }
      if (role === "staff") {
        return {
          type: "navigate",
          event: "campusflow-staff-navigate",
          tab: "services",
          label: "Department Services",
        };
      }
      if (role === "admin") {
        return {
          type: "navigate",
          event: "campusflow-admin-navigate",
          tab: "services",
          label: "Campus Service Directory",
        };
      }
    }

    if (/\b(join queue|queue pass|get token|digital queue)\b/.test(lower) && role === "student") {
      return {
        type: "navigate",
        event: "campusflow-navigate",
        tab: "join",
        label: "Join Queue",
      };
    }

    if (/\b(my requests|support requests|helpdesk|requests)\b/.test(lower)) {
      if (role === "student") {
        return {
          type: "navigate",
          event: "campusflow-navigate",
          tab: "helpdesk",
          label: "Requests & Helpdesk",
        };
      }
      if (role === "staff") {
        return {
          type: "navigate",
          event: "campusflow-staff-navigate",
          tab: "helpdesk",
          label: "Department Support Requests",
        };
      }
    }

    if (/\b(appointments|book slot)\b/.test(lower)) {
      if (role === "student") {
        return {
          type: "navigate",
          event: "campusflow-navigate",
          tab: "appointments",
          label: "Appointments",
        };
      }
      if (role === "staff") {
        return {
          type: "navigate",
          event: "campusflow-staff-navigate",
          tab: "appointments",
          label: "Scheduled Appointments",
        };
      }
    }

    if (/\b(audit log|audit trail|governance)\b/.test(lower) && role === "admin") {
      return {
        type: "navigate",
        event: "campusflow-admin-navigate",
        tab: "audit",
        label: "Administrative Audit Logs",
      };
    }

    if (/\b(overview|home|dashboard|cockpit)\b/.test(lower)) {
      if (role === "student") {
        return {
          type: "navigate",
          event: "campusflow-navigate",
          tab: "dashboard",
          label: "Student Overview",
        };
      }
      if (role === "staff") {
        return {
          type: "navigate",
          event: "campusflow-staff-navigate",
          tab: "overview",
          label: "Live Operations",
        };
      }
      if (role === "admin") {
        return {
          type: "navigate",
          event: "campusflow-admin-navigate",
          tab: "overview",
          label: "Admin Control Centre",
        };
      }
    }
  }

  // 5. Agentic "Do It For Me" Service Request Pre-Fill (Student — EN + Hindi/Hinglish)
  const requestTriggers =
    /\b(i need|apply for|submit a request|file a request|create a request|raise a request|help me get|request a|want a|correction in|spelling error|revaluation|bonafide|bona fide|fee receipt|marksheet|scholarship|library membership|transcript|internship letter|grievance|banwana|chahiye|banana hai|apply karna)\b/;
  if (role === "student" && requestTriggers.test(lower)) {
    return {
      type: "prefill_request",
      rawText: text,
    };
  }

  return null;
}

/**
 * Clean subject builder from a student's natural sentence.
 */
export function buildDraftSubject(rawText) {
  const cleaned = String(rawText || "")
    .replace(/^(hi|hello|hey|flowbot|please|can you|i need|i want to|help me|file a request for|submit a request for|apply for)\s+/i, "")
    .trim();
  if (!cleaned) return "Campus Service Request";
  const capitalized = cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  return capitalized.length > 90 ? `${capitalized.slice(0, 87)}...` : capitalized;
}

/**
 * X-Ray Inspector Knowledge Map for KIET CampusFlow sections and widgets.
 */
const XRAY_TOUR_KNOWLEDGE = {
  "hero-headline": {
    title: "KIET CampusFlow Hero Banner",
    what: "Introduces KIET CampusFlow — the unified digital platform replacing physical campus queues and scattered paperwork.",
    data: "Static brand identity paired with real-time authentication detection for one-click workspace launch.",
    action: "Click 'Explore CampusFlow' or sign in to access your role workspace.",
  },
  "hero-preview": {
    title: "Representative Workspace Snapshot",
    what: "Previews how live queue passes, service requests, and hourly counter throughput appear inside CampusFlow.",
    data: "Representative interface preview built with CampusFlow's Navy/Orange glassmorphism design system.",
    action: "Sign in as Student, Staff, or Admin to view live MongoDB-backed data.",
  },
  "hero-cta": {
    title: "Workspace Launch Controls",
    what: "Direct entry points to sign in, create a new campus account, or scroll down to the 4-stage workflow.",
    data: "Checks local JWT session to adapt between 'Explore CampusFlow' and 'Open Workspace'.",
    action: "Click 'Explore CampusFlow' to sign in.",
  },
  "student-welcome": {
    title: "Student Hub Welcome Banner",
    what: "Personalized command bar summarizing your active queue token, open requests, and one-click shortcuts.",
    data: "Combines your authenticated student profile, live Queue Ticket API, and active Support Requests.",
    action: "Use the quick-action buttons to jump straight to Services, Requests, or Join Queue.",
  },
  "student-queue": {
    title: "Live Digital Queue Pass",
    what: "Displays your real-time token number, position in line, estimated wait time, Now Serving counters, and Hold/Cancel controls.",
    data: "Synchronized in real time via authenticated Socket.IO rooms + MongoDB Ticket records.",
    action: "Tap 'Step Away' if you need a brief break without losing your spot, or 'Join a Queue' if idle.",
  },
  "student-requests": {
    title: "Active Service Requests Pulse",
    what: "Shows your most recent CF-prefixed service requests, current department, and latest status badges.",
    data: "Fetched live from GET /api/support/requests/mine and updated via Socket.IO.",
    action: "Click any request to open the Requests & Helpdesk tab and view staff replies or upload documents.",
  },
  "services-directory": {
    title: "Unified Campus Services Directory",
    what: "Searchable catalog of KIET department services with live availability badges, schedules, and Document Readiness checklists.",
    data: "Powered by Department.services in MongoDB with real-time Socket.IO availability broadcasts.",
    action: "Click any service card to check required documents, upload files, or submit a pre-filled request.",
  },
  "student-join-queue": {
    title: "Join Queue & Hourly Traffic Forecast",
    what: "Lets you pick a department, inspect historical hourly footfall (8 AM – 6 PM), and join the live digital queue.",
    data: "Aggregates historical MongoDB ticket timestamps to highlight quieter hours in green.",
    action: "Select a department card and click 'Join Queue Now' (or submit an urgent priority request).",
  },
  "student-helpdesk": {
    title: "Smart-Routed Requests & Document Tracker",
    what: "Submit new service requests with AI/deterministic Smart Department Routing and track every response and document verification.",
    data: "Uses POST /api/support/routing/recommend and real-time Socket.IO request updates.",
    action: "Click 'New Service Request' or select an existing row to inspect its activity timeline.",
  },
  "staff-command": {
    title: "Staff Operations Command Banner",
    what: "Displays your assigned department's live queue status, open support request count, and Pause/Resume controls.",
    data: "Scoped strictly to your authenticated staff department on the backend.",
    action: "Pause/resume queue intake or jump directly into Requests or Department Intelligence.",
  },
  "staff-serving": {
    title: "Live Counter Serving Console",
    what: "Call the next priority-ordered student token, start a Jitsi video consultation, mark complete/no-show, or transfer tickets.",
    data: "Live Socket.IO counter state + 5-minute no-show arrival countdown timer.",
    action: "Click 'Call Next' when ready to serve the next student in line.",
  },
  "staff-requests": {
    title: "Department Support Requests Queue",
    what: "Filterable table of student requests assigned to your department, complete with document verification and department transfer.",
    data: "Authorized via GET /api/staff/support-requests with backend department-ownership checks.",
    action: "Click any row to post a response, verify/reject documents, or transfer to another department.",
  },
  "staff-services": {
    title: "Department Services & Live Availability Manager",
    what: "Create/edit your department's services, configure mandatory document checklists, and broadcast live availability statuses.",
    data: "Persisted to Department.services and broadcast instantly via Socket.IO.",
    action: "Update a service's availability status or add operational notes to inform students immediately.",
  },
  "staff-intelligence": {
    title: "Department Service Intelligence",
    what: "Analytics for your department: request trends, average resolution time, queue peak hours, and workload metrics.",
    data: "Real MongoDB aggregation pipelines scoped to your assigned department.",
    action: "Review operational recommendations or export a CSV summary.",
  },
  "admin-command": {
    title: "Enterprise Admin Control Centre",
    what: "Institution-wide dashboard for managing KIET departments, automated queues, staff assignments, and governance.",
    data: "Real-time MongoDB counts across Departments, Staff Accounts, Feedback, and Audit Logs.",
    action: "Search departments, create new ones, or open Service Intelligence for campus-wide insights.",
  },
  "admin-services": {
    title: "Campus-Wide Service Directory Governance",
    what: "Manage every service across all KIET departments, audit incomplete service metadata, and override live availability.",
    data: "Full administrative view over Department.services with audit logging.",
    action: "Filter by department or review services missing schedules or document requirements.",
  },
  "admin-intelligence": {
    title: "Service Intelligence & Predictive Forecasting",
    what: "Executive KPIs, department bottlenecks, staff workload balance, live vs. historical queues, and directional 7-day demand forecasts.",
    data: "Computed live from MongoDB SupportRequest, Ticket, and Department collections (never hardcoded).",
    action: "Switch time ranges (7d/30d/90d), filter by department, or export CSV reports.",
  },
  "admin-audit": {
    title: "Administrative Governance & Audit Trail",
    what: "Chronological record of department edits, staff assignments, cross-department transfers, and workspace dataset controls.",
    data: "Stored in MongoDB AuditLog collection with actor attribution and timestamps.",
    action: "Review recent administrative actions or manage sandbox workspace records.",
  },
};

export function explainInspectedElement(el) {
  if (!el || typeof el.closest !== "function") {
    return {
      title: "KIET CampusFlow Element",
      what: "An interactive part of the KIET CampusFlow interface.",
      data: "Connected to the live CampusFlow web application.",
      action: "Click to interact or ask KIET FlowBot for more details.",
    };
  }

  // 1. Check nearest [data-tour] ancestor
  const tourNode = el.closest("[data-tour]");
  if (tourNode) {
    const key = tourNode.getAttribute("data-tour");
    if (key && XRAY_TOUR_KNOWLEDGE[key]) {
      return XRAY_TOUR_KNOWLEDGE[key];
    }
  }

  // 2. Fallback: inspect semantic attributes & nearest heading
  const tag = el.tagName?.toLowerCase() || "element";
  const ariaLabel = el.getAttribute?.("aria-label");
  const textSnippet = (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 72);
  const nearestCard = el.closest("section, article, nav, header, aside, form, table");
  const cardHeading = nearestCard?.querySelector?.("h1, h2, h3, h4")?.innerText?.trim();

  if (tag === "button" || el.closest("button, a")) {
    const interactive = el.closest("button, a") || el;
    const label =
      interactive.getAttribute("aria-label") ||
      (interactive.innerText || "").replace(/\s+/g, " ").trim().slice(0, 60) ||
      "Interactive Control";
    return {
      title: label,
      what: cardHeading
        ? `Action control inside "${cardHeading}" that triggers a CampusFlow workflow or navigation.`
        : "Interactive control that triggers a KIET CampusFlow action or navigation.",
      data: "Protected by CampusFlow's role-based permissions and live state synchronization.",
      action: "Exit X-Ray Mode (Esc) and click this control to run it.",
    };
  }

  if (tag === "table" || el.closest("table")) {
    return {
      title: cardHeading || "Live CampusFlow Data Table",
      what: "Displays structured operational records—such as queue tickets, service requests, staff rosters, or audit logs.",
      data: "Populated live from MongoDB via authenticated CampusFlow REST APIs.",
      action: "Click any row (outside X-Ray Mode) to inspect full details or take action.",
    };
  }

  return {
    title: ariaLabel || cardHeading || textSnippet || "CampusFlow Section",
    what: cardHeading
      ? `Part of the "${cardHeading}" module in KIET CampusFlow.`
      : "A UI module in the KIET CampusFlow workspace designed for real-time campus service management.",
    data: "Synced with your authenticated KIET CampusFlow session and live backend APIs.",
    action: "Ask KIET FlowBot a specific question about this section anytime!",
  };
}
