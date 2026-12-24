# Changelog

All notable changes, fixes, and upgrades to **KIET Smart Queue** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### KIET FlowBot 4.0 — Autonomous Campus Agent & Glossy 3D-Feel Robot Redesign (2026-12-24)

#### Added
- **Zero-Delay Voice & Live Process Flow (`frontend/src/lib/flowbotAudio.js`, `FlowBotVoiceOverlay.jsx`, `Chatbot.jsx`, `chatbotController.js`)**: Eliminated the 6-second voice delay with a **Dual Voice Engine** (`Instant` 0ms Neural voice default + inline parallel `HD Gemini 3.8` voice toggle), instant Web Audio tactile chimes, sub-50ms local fast-path for UI/theme/map/display/verify commands, and a live 4-stage animated **Process Flow Stepper**.
- **Autonomous Campus Agent Backend (`backend/services/flowbotAgent.service.js`, `POST /api/chatbot/agent-execute`)**: Gemini `gemini-3.1-flash-lite` structured tool-planner + RBAC-enforced executors that autonomously perform real campus actions hands-free across Student, Staff, and Admin workspaces (submit service requests end-to-end with real `CF-YYYY-NNNNNN` IDs, join/hold/cancel queues, call next ticket, pause/resume queue, update live service availability, reply to support requests, switch Dark/Light theme, navigate to Campus Map/Display/Verify Slip).
- **Live Agent Action Trace & Confirm-First Safety (`Chatbot.jsx`, `FlowBotVoiceOverlay.jsx`)**: Real-time step-by-step green execution trace cards inside Chat & Voice Mode, **Auto / Draft** execution mode toggle, Confirm-First guard for destructive actions (e.g., Cancel Queue), and `"campusflow-agent-sync"` live dashboard auto-refresh.
- **Glossy 3D-Feel KIET FlowBot Mascot Redesign (`frontend/src/components/robot/FlowBotAvatar.jsx`)**: Upgraded to a sculpted ceramic-pearl & deep KIET Navy companion dome with studio glass reflection sheen, scoped SVG gradients (`useId`), blooming holographic LED eyes with dual catchlights, animated magnetic hover-ring core, and 60fps audio-reactive lip-sync mouth.

### KIET FlowBot 3.0 — Living AI Voice Companion (Gemini 3.8 HD TTS, Lip-Sync & Hands-Free Mode) (2026-12-24)

#### Added
- **Expressive Human-Like Gemini 3.8 Flash-Lite TTS (`POST /api/chatbot/speak`, `backend/services/geminiFlowBot.service.js`)**: Generates natural WAV speech via `@google/genai` (`v1beta`, `gemini-3.8-flash-lite-tts`) with 4 selectable voice personas (`Kore`, `Puck`, `Aoede`, `Charon`), in-memory LRU caching, and automatic browser SpeechSynthesis fallback.
- **Real-Time Audio-Reactive Lip-Sync Engine (`frontend/src/lib/flowbotAudio.js`, `FlowBotAvatar.jsx`)**: Decodes Gemini WAV audio through Web Audio `AnalyserNode` to drive a 60fps 5-bar LED mouth equalizer, pulsing speaking halo, and 9-bar voice visualizer in sync with every syllable.
- **Hands-Free Continuous Live Companion Mode & Instant Barge-In (`FlowBotVoiceOverlay.jsx`)**: Auto-listens after each spoken reply for effortless back-and-forth voice conversation; tapping FlowBot or saying *"Stop"* interrupts playback immediately.
- **Smart Voice Navigation Actions & Draggable Personal Companion (`flowbotIntents.js`, `Chatbot.jsx`)**: Voice commands now open the **KIET Live Campus Map** (*"Which office is least crowded?"*), **Official QR Verification Slip** (*"Verify CF-2026-900001"*), and **Live TV Display Board**; floating FlowBot launcher is draggable anywhere on screen, double-clicks straight into Live Voice Mode, and greets logged-in users by first name.

### CampusFlow Standout Infrastructure — Live Campus Map, QR Verification Portal & SLA Engine (2026-12-24)

#### Added
- **Interactive KIET Live Campus Map (`frontend/src/components/CampusLiveMap.jsx`, `frontend/src/pages/CampusMapPage.jsx`, `/campus-map`, Student Dashboard `Campus Map` tab)**: Architectural SVG map of KIET blocks with real-time Socket.IO crowd heatmap glows (Quiet/Moderate/Busy), live Now Serving tokens, wait estimates, and one-click Join Queue / Service Directory navigation.
- **QR-Verifiable Digital Service Completion Slip & Verification Portal (`GET /api/support/verify/:referenceId`, `frontend/src/pages/VerifySlip.jsx`, `/verify/:referenceId`)**: Generates official printable KIET CampusFlow verification slips with scannable QR codes, SHA-256 authenticity fingerprints, verified documents list, and privacy-safe public lookup.
- **Enterprise SLA Countdown & Escalation Engine (`backend/utils/supportUtils.js`, `StaffDashboard.jsx`, `RequestDetailDrawer.jsx`)**: Computes deterministic SLA deadlines (`24h`–`48h` by category) and surfaces live `On Track`, `At Risk`, `Overdue`, and `SLA Met` badges across staff tables and request detail drawers.

### KIET FlowBot — Interactive AI Robot Companion & Co-Pilot Suite (2026-12-23)

#### Added
- **Expressive KIET FlowBot Mascot (`frontend/src/components/robot/FlowBotAvatar.jsx`)**: Custom KIET Navy (`#02324D`) & Orange (`#F36621`) SVG + Framer Motion robot with cursor-tracking eyes, natural blinking, live reactive moods (`idle`, `greeting`, `thinking`, `listening`, `happy`, `empathetic`), and `prefers-reduced-motion` support.
- **AI Document Pre-Check Scanner (Gemini Vision)** (`POST /api/documents/precheck`, `RequestDocumentsPanel.jsx`): In-memory multimodal file scan (JPG/PNG/WEBP/PDF up to 5MB, never persisted or logged) that checks clarity and document match before official upload.
- **Live Public Campus TV / Kiosk Display Board** (`GET /api/services/display-board`, `frontend/src/pages/DisplayBoard.jsx`, `/display`): Full-screen dark-navy waiting-hall display with real-time Socket.IO updates, animated Now Serving token cards, optional Web Speech voice counter announcements, fullscreen mode, and live service availability pills (zero student PII).
- **Staff AI Reply Co-Pilot & Thread Summarizer** (`POST /api/staff/support-requests/:id/ai-assist`, `RequestDetailDrawer.jsx`): Department-authorized one-click Gemini reply drafting (with suggested next status) and 3-bullet thread summarization.
- **Admin/Staff AI Executive Briefing & Printable Report** (`POST /api/{admin,staff}/intelligence/ai-briefing`, `ServiceIntelligenceDashboard.jsx`): Generates data-grounded executive briefings from live MongoDB analytics plus one-click `Print / PDF` export.
- **Multilingual EN / हिंदी KIET FlowBot** (`Chatbot.jsx`, `FlowBotVoiceOverlay.jsx`, `geminiFlowBot.service.js`): One-click `EN` / `हिंदी` toggle supporting Hindi/Hinglish voice and chat while drafting official university requests in formal English.
- **Unified Notification Bell & Action Center** (`frontend/src/components/NotificationCenter.jsx`, `DashboardSidebar.jsx`): Live Socket.IO activity popover with unread counter, mark-all-read, and one-click jump links across Student, Staff, and Admin workspaces.
- **Gemini AI Engine (`backend/services/geminiFlowBot.service.js`, `POST /api/chatbot/flowbot-draft`, `POST /api/chatbot/query`)**: Integrated official `@google/genai` SDK (`gemini-helium`, configured via `GEMINI_API_KEY` in `backend/.env`) for structured formal request drafting, grounded live-MongoDB campus Q&A, and one-click **"Polish & Draft with FlowBot AI"** inside Student Helpdesk (with clean deterministic fallback when unconfigured).
- **Agentic "Do It For Me" Co-Pilot (`frontend/src/lib/flowbotIntents.js`, `Chatbot.jsx`, `StudentDashboard.jsx`, `StudentHelpdesk.jsx`)**: Detects natural-language service needs (e.g., *"I need a bonafide certificate"*), calls `/api/chatbot/flowbot-draft`, switches to Requests & Helpdesk, and pre-fills a polished formal Subject, Description, Department, Service, and Category for 1-click confirmation.
- **Live Socket.IO Event-Reactive Robot (`frontend/src/components/robot/useFlowBotReactions.js`)**: Reacts in real time to `ticket_called`, `emergency_your_turn`, `emergency_approved`, `support_request_updated`, `support_request_transferred`, and `service_availability_updated` with animated speech alerts and one-click navigation.
- **Full Voice Co-Pilot Overlay (`frontend/src/components/robot/FlowBotVoiceOverlay.jsx`)**: Hands-free voice & command modal with pulsing soundwave rings, Web Speech STT/TTS, direct workspace navigation, Agentic pre-fill, and fallback quick-command chips.
- **"Click Anything to Explain" X-Ray Inspector (`frontend/src/components/robot/FlowBotXRayOverlay.jsx`)**: Interactive page scanner that highlights hovered widgets and opens a FlowBot breakdown card showing what each widget does, its live MongoDB/Socket.IO data source, and next action.
- **Guided Tours & Presentation Auto-Pilot (`frontend/src/components/robot/FlowBotTourOverlay.jsx`, `frontend/src/lib/flowbotTours.js`)**: Role-aware spotlight walkthroughs for Public, Student, Staff, and Admin workspaces plus an auto-advancing **Auto-Pilot Showcase** mode (`Demo` button or `Ctrl+Shift+D`) with progress bar, Pause/Resume, and optional voice narration.

#### Changed
- **Global Availability & Tour Anchors (`frontend/src/App.jsx`, `Home.jsx`, `StudentDashboard.jsx`, `StaffDashboard.jsx`, `AdminDashboard.jsx`)**: Enabled KIET FlowBot across Public, Student, Staff, Admin, and Profile routes (hidden on Login, Signup, and Guest QR routes) and added `data-tour` anchors and tab-navigation listeners across dashboards.

### KIET CampusFlow 2.0 — Bento Student Cockpit, Command Centres & Clean Product Presentation (2026-12-23)

#### Changed
- **Student Dashboard Redesign (`frontend/src/pages/student/StudentDashboard.jsx`)**: Replaced generic 4-card template with an asymmetric enterprise bento cockpit featuring a personalized Deep-Navy glass welcome hero, enriched live digital queue pass (`#D003`, progress bar, Now Serving pills), live Active Service Requests tracker (`CF-2026-900001`..), Campus Services live availability grid, pre-populated Crowd Pulse, and glass AI Assistant launch card; stabilized `joinRoomOnce` via `ticketIdRef`.
- **Staff & Admin Command Centres (`StaffDashboard.jsx`, `AdminDashboard.jsx`, `Profile.jsx`, `NotFound.jsx`)**: Upgraded Staff & Admin headers into deep-navy glass operations/control banners, synchronized `Profile.jsx` sidebar tabs & tab-state navigation across all roles, and moved Admin-only `DemoControlsCard` to Governance/Audit Logs.
- **Clean Product Presentation (`App.jsx`, `DemoControlsCard.jsx`, `backend/services/demoSeed.service.js`)**: Removed visible floating `"DEMO ENVIRONMENT — SAMPLE DATA"` badge and cleaned all seeded display names/locations/hours/descriptions to natural product language while preserving 100% of `isDemo: true`, `DEMO_MODE`, and backend data isolation.

#### Fixed
- **Active Ticket `D003` Persistence & Scoping (`backend/controllers/studentController.js`, `backend/services/demoSeed.service.js`)**: Assigned deterministic stable ObjectIds to seeded demo accounts so reseeding never invalidates active JWT sessions; added `getDemoScopeFilter`, `serviceName`, `priority`, and timestamps to `getMyActiveTicket`.

### Master Frontend Transformation — Glassmorphism, Rich Motion & Design System (2026-12-23)

#### Added
- **Selective Glassmorphism & Ambient Tokens (`frontend/src/index.css`)**: Added Light & Dark glass tokens (`--glass-bg`, `--glass-bg-strong`, `--glass-border`, `--glass-highlight`, `--glass-blur`), `.cf-glass` / `.cf-glass-strong` / `.cf-glass-navy` primitives with `@supports not (backdrop-filter)` solid fallbacks, `.cf-ambient-mesh`, `.cf-orb`, and themed chart tooltips.
- **Expanded UI Component Library (`frontend/src/components/ui/`)**: Added `GlassCard`, `AnimatedCounter` (respecting `prefers-reduced-motion`), `ProgressIndicator`, `ErrorState`, `Avatar`, `SearchBar`, and `IconButton`; upgraded `StatCard` (supporting `hint`/`subtext` + animated numeric counters), `Modal`, and `CommandPalette` (role-aware student actions + glass panel).
- **Expanded Motion System (`frontend/src/lib/motion.js`)**: Added `fadeIn`, `fadeUp`, `fadeDown`, `scaleIn`, `slideInRight`, `slideInLeft`, `messageEntrance`, `cardHover`, `SPRING_SNAPPY`, and `SPRING_GENTLE`.
- **Documentation (`FRONTEND_DESIGN_SYSTEM.md`, `FRONTEND_QA_REPORT.md`)**: Documented brand palette, glassmorphism rules, Light/Dark theme architecture, motion system, component library, accessibility, and QA verification results.

#### Changed
- **Zero-Flash System Theme Support (`frontend/index.html`, `frontend/src/lib/theme.js`, `frontend/src/App.jsx`)**: Pre-paint script now respects `prefers-color-scheme: dark` on first visit with live OS sync (`initSystemThemeSync`) and glassmorphic toasts.
- **Flagship Landing, Auth, Guest, Assistant & Intelligence UI (`Home.jsx`, `Login.jsx`, `Signup.jsx`, `GuestJoin.jsx`, `DashboardSidebar.jsx`, `Chatbot.jsx`, `ServiceIntelligenceDashboard.jsx`, `DemoModeBanner.jsx`)**: Transformed landing page with *"Your Campus. Connected."* hero, glassmorphic representative interface preview, and 4-step workflow; upgraded auth/guest forms to `.cf-glass-strong`; added animated assistant messages and themed Light/Dark Recharts tooltips.

### Phase 9 — Demo Data & Presentation Mode (2026-12-23)

#### Added
- **Server-Side Demo Isolation (`backend/utils/demoMode.js`, `authController.js`, `authMiddleware.js`, `supportController.js`, `serviceController.js`, `intelligence.service.js`, `chatbotController.js`, `studentController.js`, `adminController.js`)**: Added backward-compatible `isDemo` and `demoKey` markers on `User`, `Department`, `Queue`, `SupportRequest`, `Ticket`, and `AuditLog`; embedded `isDemo` in JWTs; blocked demo accounts when `DEMO_MODE !== "true"`; and enforced strict server-side `getDemoScopeFilter` isolation so demo and production data never overlap.
- **Idempotent Demo Seed, Reset & Reseed Engine (`backend/services/demoSeed.service.js`, `backend/scripts/seedDemoData.js`, `backend/package.json`)**: Added `npm run demo:seed`, `demo:reset`, and `demo:reseed` provisioning 6 realistic sample departments, 19 services across all availability states, 6 demo accounts, 5 interconnected showcase requests (`CF-2026-900001`..`900005`), 65 historical requests across 35 active days (unlocking high-confidence forecasts), 6 queues, 46 live + historical tickets, and 3 synthetic sample PDFs in `backend/private_storage/documents/`.
- **Admin Demo Controls & Presentation Badge (`backend/controllers/demoController.js`, `backend/routes/demoRoutes.js`, `DemoModeBanner.jsx`, `DemoControlsCard.jsx`)**: Added `/api/demo/status` and admin-only `/api/admin/demo/{status,seed,reset,reseed}` with `AuditLog` tracking, subtle `DEMO ENVIRONMENT — SAMPLE DATA` pill, and confirmed Reset dialog.
- **Presentation Guide (`DEMO_PRESENTATION_GUIDE.md`)**: Complete 8–10 minute demonstration walkthrough, provisioning guide, and troubleshooting reference.

### Phase 8 — Service Intelligence & Predictive Analytics (2026-12-23)

#### Added
- **MongoDB Aggregation & Forecasting Engine (`backend/services/intelligence.service.js`)**: Added read-only aggregation pipelines for Executive Overview (with honest prior-period comparisons), Request Demand Analytics (daily/weekly/monthly + distributions), Department & Service Performance (ageing `>72h`/`>7d`, transparent bottleneck rules, transfer pairs, availability disruptions), Live vs. Historical Queue Intelligence (explicitly reporting wait-accuracy schema limitation), Staff Workload Distribution, explainable 7-day moving-average + day-of-week Predictive Demand Forecasts (guarded by >= 7 active days & >= 10 requests), advisory Operational Recommendations, and PII-free formula-safe CSV export.
- **Role-Scoped Intelligence APIs (`backend/controllers/intelligenceController.js`, `backend/routes/intelligenceRoutes.js`, `backend/server.js`)**: Mounted `/api/admin/intelligence/*` (admin-only) and `/api/staff/intelligence/*` (staff-only, server-enforced department scoping) with `/summary`, `/overview`, `/requests`, `/departments`, `/services`, `/queues`, `/staff-workload`, `/forecasts`, `/recommendations`, and `/export`.
- **Database Indexes (`backend/models/SupportRequest.js`, `backend/models/Ticket.js`)**: Added `{ createdAt: -1, status: 1 }`, `{ department: 1, createdAt: -1 }` on `SupportRequest` and `{ createdAt: -1 }` on `Ticket` to accelerate date-window aggregations.
- **Admin & Staff Service Intelligence UI (`frontend/src/services/intelligence.js`, `frontend/src/components/intelligence/ServiceIntelligenceDashboard.jsx`, `AdminDashboard.jsx`, `StaffDashboard.jsx`)**: Added interactive date/department/status/category filter bar, Executive KPI cards, Recharts demand & peak-hour charts, department bottleneck table, live vs. historical queue panels, directional forecast view, staff workload overview, operational recommendation cards, and CSV export.

### Phase 7 — Smart Department Routing (2026-12-23)

#### Added
- **Deterministic Routing Recommendation Engine (`backend/services/routing.service.js`)**: Explainable scoring engine (`recommendDepartmentRouting`, `getRoutingRecommendationFromDB`) matching student text and category against active MongoDB departments and services (exact match, category, keywords/synonyms, department scope, live availability signal) with `high | medium | low` confidence tiers and honest low-confidence manual-selection fallback.
- **Request Transfer & Routing APIs (`backend/models/SupportRequest.js`, `backend/controllers/supportController.js`, `backend/routes/supportRoutes.js`, `backend/routes/staffRoutes.js`)**: Added `transferHistory[]` and `"transferred"` activity timeline events on `SupportRequest`; added `POST /api/support/routing/recommend`, `GET /api/support/routing/destinations`, and `POST /api/support/requests/:id/transfer` (alias `/api/staff/support-requests/:id/transfer`) with strict department ownership/admin checks, closed-request protection, `AuditLog` tracking, and verified-room Socket.IO notifications (`support_request_transferred`, `support_request_transferred_in`, `support_request_transferred_out`).
- **AI Campus Assistant Routing Integration (`backend/controllers/chatbotController.js`, `Chatbot/main.py`)**: Injected live `routingSuggestion` into assistant context and offline fallback so routing questions receive grounded department/service recommendations, live availability, alternatives, and clickable workflow actions while preserving normalized `sources: [{ type, label }]`.
- **Student Routing & Staff Transfer UI (`StudentHelpdesk.jsx`, `RequestDetailDrawer.jsx`, `StaffDashboard.jsx`, `frontend/src/services/support.js`)**: Added debounced Smart Department Routing recommendation card with availability badge, match explanation, alternatives, and submission confirmation strip for students; added two-step Review & Confirm department transfer panel and distinct transfer timeline events for staff/admins.

### Phase 6 — Intelligent AI Campus Assistant (2026-12-23)

#### Fixed
- **Chatbot Blank Screen on Response (`frontend/src/components/Chatbot.jsx`, `backend/controllers/chatbotController.js`)**: Fixed fatal React render crash (`Objects are not valid as a React child`) caused by rendering `{ type, label }` source objects directly as JSX children. Added defensive response normalization (`normalizeSources`, `normalizeActions`, `normalizeOptions`), safe `**bold**` rendering, explicit HTTP 400/401/403/429/5xx/timeout handling, and a local `ChatbotErrorBoundary` so chatbot errors can never unmount the main application.

#### Added
- **Context-Aware Backend Proxy (`backend/controllers/chatbotController.js`)**: Verified JWT / `x-guest-token` identity on the server (ignoring client-supplied `userId`/`role`), added per-session rate limiting (25 req/min), assembled owner-scoped live context (Campus Services, Document Requirements, Live Availability, Student Support Requests & verification status, Active Queue Ticket), and added a grounded Node-side offline fallback when FastAPI is unavailable.
- **Upgraded FastAPI AI Assistant (`Chatbot/main.py`, `Chatbot/Knowledge.txt`)**: Added env-configurable Ollama (`OLLAMA_URL`, `OLLAMA_MODEL`, `OLLAMA_TIMEOUT`), isolated per-session conversation memory + follow-up focus (`reset: true` supported), grounded request-aware assistance (`CF-YYYY-NNNNNN`, staff responses, rejected/pending docs), service discovery with honest `"Availability not updated"` reporting, `<untrusted_context>` anti-prompt-injection RAG prompting, empathetic frustration escalation (without auto-mutating priority/emergency), and structured `{ answer, sources, actions, options, escalated }` responses while preserving `/analyze-sentiment`.
- **Upgraded Frontend Assistant (`frontend/src/components/Chatbot.jsx`, `frontend/src/pages/student/StudentDashboard.jsx`)**: Switched to authenticated `api` client, added session-change chat isolation, reset-to-backend sync, source reference badges, clickable workflow navigation buttons (`campusflow-navigate` event + router state), empathetic escalation badge, Escape-key close, and responsive mobile layout.

### Phase 5 — Live Service Availability (2026-12-23)

#### Added
- **Availability, Schedule & History Schema (`backend/models/Department.js`, `backend/utils/availabilityUtils.js`)**: Extended `Department.services[]` with `availability` (`not-updated | available | busy | limited-capacity | temporarily-unavailable | closed`, manual override + expiry, operational note, expected reopening time, max capacity), `schedule` (`workingDays`, `openTime`, `closeTime`, `breakStart`, `breakEnd`, configurable `timezone` defaulting to `CAMPUS_TIMEZONE || "Asia/Kolkata"`), and `availabilityHistory[]`.
- **Live Availability APIs (`backend/controllers/serviceController.js`, `backend/routes/serviceRoutes.js`)**: Added `GET /api/services/:serviceId/availability`, `PATCH /api/services/:serviceId/availability`, `POST /api/services/:serviceId/availability/restore`, `PUT /api/services/:serviceId/schedule`, and `GET /api/services/:serviceId/availability/history` with strict staff department ownership and admin oversight.
- **Real-Time Socket.IO Availability (`backend/server.js`)**: Added `join_services_directory` room and safe `service_availability_updated` broadcasts to `services_directory`, `support_dept_<deptId>`, and `admin_room` (zero internal staff IDs or audit history exposed to students).
- **Queue Availability Guard (`backend/controllers/studentController.js`)**: Prevents new queue joins for services whose effective availability is `closed` or `temporarily-unavailable` while preserving all existing active tickets.
- **Frontend Live Availability UI (`availabilityConstants.js`, `ServiceAvailabilityModal.jsx`, `CampusServiceDirectory.jsx`, `ServiceDetailDrawer.jsx`, `ServiceManager.jsx`)**: Live status badges (`Availability not updated` when unconfigured), availability filter, real-time updates + reconnect refresh, and 3-tab Staff/Admin Live Status / Operational Schedule / Availability History modal.

### Phase 4 — Smart Document Readiness (2026-12-23)

#### Added
- **Structured Document Requirements (`backend/models/Department.js`, `backend/utils/serviceUtils.js`)**: Extended `Department.services[]` with `documentRequirements[]` (`name`, `description`, `mandatory`, `allowDigitalUpload`, `acceptedFormats`, `maxSizeMB`, `instructions`, `requiresVerification`) while syncing legacy `requiredDocuments[]`.
- **Private Document Storage & Upload Pipeline (`backend/services/documentStorage.service.js`, `backend/middleware/uploadDocument.js`, `backend/controllers/documentController.js`, `backend/routes/documentRoutes.js`)**: Added `/api/documents` endpoints with Multer memory buffer validation, strict MIME + extension whitelist (`PDF`, `JPG`, `JPEG`, `PNG`), opaque UUID filenames stored in `backend/private_storage/documents/` (outside public `/uploads`, gitignored), authenticated streaming retrieval, and staff/admin verification (`pending | verified | rejected`) with `verificationHistory[]` kept separate from `SupportRequest.status`.
- **Student Document Readiness Checklist (`ServiceDetailDrawer.jsx`)**: Dynamic readiness indicator (`Not Started`, `In Progress`, `Ready to Submit`), progress bar, mandatory/optional badges, missing-mandatory callouts, reset option, and local persistence.
- **Document Upload & Staff Verification UI (`frontend/src/services/documents.js`, `RequestDocumentsPanel.jsx`, `ServiceManager.jsx`)**: Added structured Document Requirements Builder for staff/admins, per-requirement student file upload/replace/remove, authenticated blob preview/download, and staff Verify/Reject controls with rejection feedback inside `RequestDetailDrawer`.

### Phase 3 — Unified Campus Service Directory (2026-12-23)

#### Added
- **Extended Service Metadata (`backend/models/Department.js`, `backend/utils/serviceUtils.js`)**: Backward-compatibly extended `Department.services[]` subdocuments with `shortDescription`, `detailedDescription`, `category`, `requiredDocuments[]`, `eligibility`, `instructions[]`, `location`, `operatingHours`, `contactInfo`, `isActive`, `supportsDigitalRequest`, `supportCategory`, `supportsAppointment`, `updatedBy`, and subdocument timestamps while preserving `name` and `estimatedDuration`.
- **Campus Services REST API (`backend/routes/serviceRoutes.js`, `backend/controllers/serviceController.js`)**: Mounted `/api/services` with public/student discovery (`GET /`, `GET /department/:departmentId`, `GET /:serviceId`) and role/department-enforced management (`GET /manage`, `POST /`, `PUT /:serviceId`, `PATCH /:serviceId/status`) plus admin `AuditLog` entries.
- **Student Service Directory (`CampusServiceDirectory.jsx`, `ServiceDetailDrawer.jsx`)**: Searchable, filterable directory by department, category, and digital-request support, with an interactive document checklist, step-by-step instructions, counter/contact details, and direct handoff into the existing SupportRequest, Join Queue, and Appointments workflows.
- **Staff & Admin Service Management (`ServiceManager.jsx`)**: Department-scoped service CRUD and visibility toggles for staff, plus cross-department governance and incomplete-service review for admins.

#### Changed
- Updated `backend/server.js` CORS `methods` to include `PATCH` and mounted `/api/services`.
- Integrated `Campus Services` into `StudentDashboard` (plus `/student/services` direct route in `App.jsx`), `Dept. Services` into `StaffDashboard`, and `Service Directory` into `AdminDashboard`.

### Phase 2 — Advanced Service Request Tracking & Management (2026-12-23)

#### Added
- **Atomic Reference IDs (`backend/models/Counter.js`, `backend/utils/supportUtils.js`)**: Concurrency-safe `CF-YYYY-NNNNNN` reference IDs generated atomically on the backend with a sparse unique index on `SupportRequest.referenceId`.
- **Response History & Activity Timeline (`backend/models/SupportRequest.js`)**: Extended `SupportRequest` with `responses[]`, `activityHistory[]`, and `lastActivityAt` while preserving `staffResponse`, `resolvedBy`, and `respondedAt` and synthesizing fallback timelines for legacy records.
- **Detail & Admin Endpoints (`backend/routes/supportRoutes.js`, `backend/controllers/supportController.js`)**: Added `GET /api/support/requests/:id` (owner/department/admin authorized) and `GET /api/support/requests/admin`, plus query filtering (`search`, `status`, `category`, `departmentId`) and strict status-transition validation (`closed` is terminal).
- **Shared Request Detail Drawer (`frontend/src/components/support/RequestDetailDrawer.jsx`, `frontend/src/lib/supportConstants.js`)**: Slide-over detail drawer showing copyable Reference ID, metadata, chronological response history, activity timeline, and staff status/response composer.
- **Backend Automated Unit Tests (`backend/tests/supportRequest.test.js`)**: 7 passing `node --test` unit tests covering input validation/sanitization, status transitions, legacy serialization, and concurrent atomic reference ID generation.

#### Changed
- **Hardened Socket.IO Security (`backend/server.js`, `frontend/src/services/socket.js`, `frontend/src/pages/Login.jsx`)**: Added JWT + `TokenBlacklist` handshake verification, enforced server-side authorization on `join_user`, `join_admin`, and new `join_support_department` rooms (`support_dept_<departmentId>`), and scoped `support_request_created` / `support_request_updated` emissions strictly to verified department staff and the owning student.
- **Student & Staff Request Workspaces (`StudentHelpdesk.jsx`, `StaffDashboard.jsx`)**: Added search, status/department/category filters, structured tables with Reference IDs and response counts, detail drawer integration, and real-time refresh.

### Phase 1 — KIET CampusFlow Branding, UI/UX & Motion Transformation (2026-12-23)

#### Added
- **Reusable Motion System** (`frontend/src/lib/motion.js`): Standardised Framer Motion timing constants (`150ms`–`280ms`), easing curves (`[0.22, 1, 0.36, 1]`), page/tab/stagger/modal variants, wrapped globally in `<MotionConfig reducedMotion="user">`.
- **Theme Utility** (`frontend/src/lib/theme.js`): Separated `readTheme` and `setTheme` from `ThemeToggle.jsx` for Fast Refresh compliance and shared use.
- **Enterprise UI Component Library** (`frontend/src/components/ui/`): `Button`, `Badge`, `Card` / `CardHeader` / `StatCard`, `Modal` / `ConfirmDialog`, `Skeleton` / `CardSkeleton` / `TableSkeleton` / `PageLoader`, `EmptyState`, `PageHeader`, and `CommandPalette` (`Ctrl+K` / `Cmd+K`).
- **404 Page** (`frontend/src/pages/NotFound.jsx`): Branded fallback route mounted at `*`.

#### Changed
- **Global Branding (`KIET Smart Queue` → `KIET CampusFlow`)**: Updated page titles, metadata, `index.html` (loaded `Plus Jakarta Sans` & `Inter`), `public/sw.js`, navigation, footer, auth screens, dashboards, guest QR flow, chatbot, feedback modals, and error boundary with the official KIET logo and sampled brand palette (KIET Navy `#02324D`, KIET Orange `#F36621`, Canvas `#F5F7FA`, Surface `#FFFFFF`).
- **Design System (`frontend/src/index.css`)**: Replaced heavy glassmorphism and `!important` theme overrides with clean semantic light-first enterprise tokens and full dark mode support, reducing production CSS bundle size from `104.9 kB` to `60.3 kB`.
- **Navigation & Logout Safety**: Redesigned `DashboardSidebar` in deep KIET Navy with animated orange active indicator and `Ctrl+K` trigger; updated `DashboardSidebar` and `Navbar` sign-out to call `logoutUser()` (`POST /api/auth/logout`) before clearing `localStorage`.
- **Pages & Dashboards Redesigned**: `Home`, `About`, `Login`, `Signup`, `Profile`, `GuestEntry`, `GuestJoin`, `GuestTicket`, `StudentDashboard`, `StaffDashboard`, `AdminDashboard`, `StudentHelpdesk`, `AdminAnalytics`, `Chatbot`, `VideoCallModal`, `FeedbackPrompt`, `FeedbackModal`, `QueueRunner`.

#### Fixed
- Resolved all 8 pre-existing frontend ESLint issues (7 errors, 1 warning) -> **0 errors, 0 warnings**.
- Fixed `AdminDashboard` feedback fetch to use the configured `api` Axios client (`api.get("/admin/feedback")`) instead of hardcoded relative `fetch("/api/admin/feedback")`.
- Fixed `StudentDashboard` crowd status mapping to read backend `queueLength` and `GREEN` / `YELLOW` / `RED` levels accurately.
- Removed dead top-level `<nav>` JSX expression in `frontend/src/main.jsx`.

### Phase 0 — Initial Project Audit & Knowledge Base
- Created initial project knowledge base and audit baseline documentation (read-only audit, no application source code modified):
  - `PROJECT_CONTEXT.md` — full project overview, folder/file responsibilities, environment variable reference (names only), feature verification matrix, known technical limitations, baseline check results, and regression checklist.
  - `ARCHITECTURE.md` — system architecture diagram, frontend/backend/AI module interactions, database ER diagram and schema summary, and Socket.IO room/event map.
  - `API_REFERENCE.md` — complete REST API reference for Express backend (`/api/*`) and FastAPI chatbot service.
  - `CHANGELOG.md` — change tracking log.

### Baseline Snapshot (`main` @ `40a5c0a`)
- `frontend` production build (`npm run build`): Passing.
- `frontend` ESLint (`npm run lint`): 8 pre-existing issues (7 errors, 1 warning) recorded in `PROJECT_CONTEXT.md`.
- `backend` syntax check (`node --check backend/server.js`): Passing.
- `Chatbot` syntax check (`python -m py_compile`): Passing.
