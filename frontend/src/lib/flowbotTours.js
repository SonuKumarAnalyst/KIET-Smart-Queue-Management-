/**
 * KIET FlowBot — Role-Aware Guided Website Tours & Contextual Prompts
 */

export const FLOWBOT_TOURS = {
  public: [
    {
      selector: '[data-tour="hero-headline"]',
      title: "Welcome to KIET CampusFlow!",
      body: "I'm KIET FlowBot, your campus guide. CampusFlow unifies service discovery, document readiness, live queues, and request tracking in one place.",
      mood: "greeting",
    },
    {
      selector: '[data-tour="hero-preview"]',
      title: "Live Workspace Snapshot",
      body: "Here is a preview of how students track active queue tokens, verified service requests, and live department availability in real time.",
      mood: "happy",
    },
    {
      selector: "#how-it-works",
      title: "Discover → Prepare → Access → Track",
      body: "Every campus workflow follows four clear stages so you never stand in the wrong queue or arrive missing a required document.",
      mood: "idle",
    },
    {
      selector: '[data-tour="hero-cta"]',
      title: "Ready to Explore?",
      body: "Sign in with your KIET student, staff, or admin account to enter your personalized workspace—or ask me any question right here!",
      mood: "happy",
    },
  ],

  student: [
    {
      tab: "dashboard",
      selector: '[data-tour="student-welcome"]',
      title: "Your Personal Student Hub",
      body: "Welcome to your KIET CampusFlow cockpit! From here you get a live summary of your active queue token, open requests, and one-click actions.",
      mood: "greeting",
    },
    {
      tab: "dashboard",
      selector: '[data-tour="student-queue"]',
      title: "Live Digital Queue Pass",
      body: "Track your live token number, queue position, estimated wait time, and Now Serving counters—or tap Step Away if you need a short break.",
      mood: "happy",
    },
    {
      tab: "dashboard",
      selector: '[data-tour="student-requests"]',
      title: "Real-Time Service Requests",
      body: "Every request receives a unique CF reference ID. Monitor staff replies, document verifications, and status updates right from your overview.",
      mood: "idle",
    },
    {
      tab: "services",
      selector: '[data-tour="services-directory"]',
      title: "Unified Campus Services Directory",
      body: "Browse all active KIET departments and services, check live counter availability, and open any service to review its Document Readiness Checklist.",
      mood: "happy",
    },
    {
      tab: "join",
      selector: '[data-tour="student-join-queue"]',
      title: "Join Queue & Hourly Traffic",
      body: "Inspect historical hourly footfall before joining a queue, or submit an emergency priority request with supporting proof when urgent.",
      mood: "idle",
    },
    {
      tab: "helpdesk",
      selector: '[data-tour="student-helpdesk"]',
      title: "Smart-Routed Requests & Tracking",
      body: "Describe your issue and Smart Department Routing recommends the right office automatically. Click any row to view its full timeline and upload documents!",
      mood: "happy",
    },
  ],

  staff: [
    {
      tab: "overview",
      selector: '[data-tour="staff-command"]',
      title: "Staff Operations Command Centre",
      body: "Hi! I'm KIET FlowBot. This banner shows your live department status, pending support requests, and quick Pause/Resume queue controls.",
      mood: "greeting",
    },
    {
      tab: "overview",
      selector: '[data-tour="staff-serving"]',
      title: "Live Counter Serving Controls",
      body: "Call the next priority-ordered token, launch a one-click Jitsi video consultation, mark complete or no-show, add internal notes, or transfer tickets.",
      mood: "happy",
    },
    {
      tab: "helpdesk",
      selector: '[data-tour="staff-requests"]',
      title: "Department Requests & Verification",
      body: "Open any assigned student request to post responses, verify or reject uploaded documents, or reassign misrouted requests to another department.",
      mood: "idle",
    },
    {
      tab: "services",
      selector: '[data-tour="staff-services"]',
      title: "Manage Services & Live Availability",
      body: "Configure your department's services, mandatory document requirements, operating hours, and real-time availability status.",
      mood: "idle",
    },
    {
      tab: "intelligence",
      selector: '[data-tour="staff-intelligence"]',
      title: "Department Service Intelligence",
      body: "Monitor your department's request volume, resolution times, queue peaks, and advisory operational recommendations—scoped strictly to your office.",
      mood: "happy",
    },
  ],

  admin: [
    {
      tab: "overview",
      selector: '[data-tour="admin-command"]',
      title: "Enterprise Campus Control Centre",
      body: "Welcome! I'm KIET FlowBot. From here you manage university departments, automated queues, staff rosters, and institutional governance.",
      mood: "greeting",
    },
    {
      tab: "services",
      selector: '[data-tour="admin-services"]',
      title: "Campus-Wide Service Directory",
      body: "Review and govern services across every KIET department, check completeness, and control service visibility and availability.",
      mood: "idle",
    },
    {
      tab: "intelligence",
      selector: '[data-tour="admin-intelligence"]',
      title: "Service Intelligence & Forecasting",
      body: "Analyze real MongoDB aggregations: resolution rates, department bottlenecks, live vs. historical queues, 7-day demand forecasts, and CSV exports.",
      mood: "happy",
    },
    {
      tab: "audit",
      selector: '[data-tour="admin-audit"]',
      title: "Governance & Audit Trail",
      body: "Track every administrative department change, staff assignment, and cross-department transfer in a chronological audit log.",
      mood: "idle",
    },
  ],
};

export function resolveTourKey(pathname) {
  if (pathname.startsWith("/student")) return "student";
  if (pathname.startsWith("/staff")) return "staff";
  if (pathname.startsWith("/admin")) return "admin";
  return "public";
}

export function getContextualGreeting(pathname) {
  if (pathname.startsWith("/student")) {
    return {
      title: "Hi! I'm KIET FlowBot",
      text: "Want a quick guided tour of your Student Hub, or need help checking a request?",
    };
  }
  if (pathname.startsWith("/staff")) {
    return {
      title: "KIET FlowBot Ready",
      text: "Take a 20-second tour of counter operations, verification, and Dept. Intelligence.",
    };
  }
  if (pathname.startsWith("/admin")) {
    return {
      title: "KIET FlowBot Ready",
      text: "Take a quick walkthrough of Campus Governance & Service Intelligence.",
    };
  }
  return {
    title: "Hi! I'm KIET FlowBot",
    text: "New to KIET CampusFlow? Let me walk you around the platform!",
  };
}
