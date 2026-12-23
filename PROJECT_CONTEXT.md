# KIET Smart Queue — Project Context & Audit Baseline

> **Last Audited:** 2026-12-23  
> **Git Baseline:** Branch `main` at commit `40a5c0a` (`Improve responsive UI and campus branding`), working tree clean prior to documentation creation.

---

## 1. Project Overview

**KIET Smart Queue** is a full-stack, real-time digital campus queue management system built for **KIET Deemed To Be University** to replace physical lines across campus departments (e.g., Registrar, IT Helpdesk, Accounts).

It consists of three services in a single repository:
1. **Frontend (`frontend/`)** — React 19 + Vite 7 + Tailwind CSS v4 + Framer Motion + Recharts + Socket.IO Client (deployed on Netlify).
2. **Backend (`backend/`)** — Node.js (ESM) + Express 5 + Mongoose 9 + MongoDB + Socket.IO 4 + Web Push + Nodemailer + Multer (deployed on Render).
3. **AI Chatbot & Sentiment Service (`Chatbot/`)** — Python + FastAPI + Uvicorn + Motor (async MongoDB) + Ollama (`tinyllama:latest`) (auto-spawned by backend in local dev or deployed separately on Render).

---

## 2. Repository Structure & Key File Responsibilities

```text
campus-queue-management-system/
├── README.md                          # Project overview, screenshots, setup & deployment summary
├── PROJECT_CONTEXT.md                 # This file: full project audit, workflows, limitations, baseline
├── ARCHITECTURE.md                    # System architecture, module interactions, data & Socket.IO flows
├── API_REFERENCE.md                   # Complete REST API & Socket.IO contract reference
├── CHANGELOG.md                       # Running log of future changes & upgrades
├── images/                            # Project screenshots for README
│
├── backend/
│   ├── server.js                      # Express app, CORS, route mounting, Socket.IO server, Chatbot auto-spawn
│   ├── config/db.js                   # Mongoose MongoDB connection
│   ├── middleware/
│   │   ├── authMiddleware.js          # `protect` JWT verification + TokenBlacklist check
│   │   └── uploadEmergency.js         # Multer disk storage (JPEG/PNG/PDF, 5 MB limit) -> uploads/emergency_proofs
│   ├── models/                        # 14 Mongoose schemas (User, Department, Queue, Ticket, Appointment,
│   │                                  #   Emergency, Feedback, SupportRequest, CallSession, StaffQr,
│   │                                  #   QrSession, PushSubscription, TokenBlacklist, AuditLog)
│   ├── routes/                        # 11 Express routers mounted under /api/*
│   ├── controllers/                   # 11 controllers implementing business logic & Socket.IO emissions
│   ├── services/
│   │   ├── crowdStatus.service.js     # Real-time queue length, dynamic service-time avg, GREEN/YELLOW/RED level
│   │   └── email.service.js           # Gmail SMTP (Nodemailer) student ticket status emails
│   └── utils/
│       ├── push.js                    # Web Push (VAPID) initialization & sendPushToUser()
│       └── queueUtils.js              # calculatePosition() priority-aware queue position helper
│
├── frontend/
│   ├── index.html                     # Entry HTML, theme bootstrap script, KIET branding metadata
│   ├── vite.config.js                 # Vite config + `/api` dev proxy to http://localhost:5000
│   ├── public/
│   │   ├── sw.js                      # Service worker (Web Push & notification click handler)
│   │   ├── _redirects                 # Netlify SPA fallback redirects
│   │   └── assets/                    # KIET campus photo & university logo
│   └── src/
│       ├── main.jsx                   # ReactDOM mount with HashRouter & `/sw.js` registration
│       ├── App.jsx                    # Lazy routes, Layout wrapper, ProtectedRoute, global overlays
│       ├── index.css                  # Tailwind v4 `@theme`, dark/light CSS variables, responsive rules
│       ├── services/                  # Axios client (`api.js`), Socket.IO singleton (`socket.js`), domain clients
│       ├── components/                # Shared UI (Navbar, Footer, DashboardSidebar, ThemeToggle, Chatbot,
│       │                              #   VideoCallModal, ProtectedRoute, ErrorBoundary, SmoothScroll)
│       │   ├── admin/AdminAnalytics.jsx
│       │   └── student/               # FeedbackPrompt, FeedbackModal, StudentHelpdesk, QueueRunner, CampusMap
│       └── pages/
│           ├── Home.jsx, About.jsx, Login.jsx, Signup.jsx, Profile.jsx
│           ├── student/StudentDashboard.jsx
│           ├── staff/StaffDashboard.jsx
│           ├── admin/AdminDashboard.jsx
│           └── guest/                 # GuestEntry.jsx, GuestJoin.jsx, GuestTicket.jsx
│
└── Chatbot/
    ├── main.py                        # FastAPI server (:8005): `/chat` & `/analyze-sentiment`, Motor DB access, Ollama
    ├── Knowledge.txt                  # Plain-text FAQ knowledge base for keyword RAG
    ├── requirements.txt               # Python dependencies
    └── analytics/                     # Implemented but NOT wired into main.py
        ├── handler.py                 # AnalyticsHandler
        ├── intent_detector.py         # Rule-based analytics intent & department hint detector
        ├── queue_analytics.py         # MongoDB aggregation pipelines (wait/service/busy hours)
        └── respnse_formatter.py       # Natural-language formatter (note typo in filename)
```

---

## 3. Environment Variables (Names Only)

> **Security Rule:** Never commit or document secret values, passwords, tokens, or private keys.

### Backend (`backend/.env`)
| Variable | Required | Used In | Purpose |
| --- | --- | --- | --- |
| `PORT` | Optional (default `5000`) | `server.js` | HTTP/Socket.IO listening port |
| `MONGO_URI` | Required | `config/db.js`, `Chatbot/main.py` | MongoDB connection string |
| `JWT_SECRET` | Required | `authMiddleware.js`, `authController.js` | Signing & verifying 30-day JWTs |
| `FRONTEND_BASE_URL` | Required | `server.js`, `staffController.js`, `guestController.js` | CORS allowlist, QR redirect URLs, Push click URLs |
| `VAPID_PUBLIC_KEY` | Optional | `utils/push.js` | Web Push VAPID public key |
| `VAPID_PRIVATE_KEY` | Optional | `utils/push.js` | Web Push VAPID private key |
| `EMAIL_USER` | Optional | `services/email.service.js`, `authController.js` | Gmail SMTP sender address |
| `EMAIL_PASS` | Optional | `services/email.service.js`, `authController.js` | Gmail SMTP app password |
| `CHATBOT_URL` | Optional (default `http://localhost:8005`) | `server.js`, `chatbotController.js`, `studentController.js` | External FastAPI chatbot base URL (disables local auto-spawn if set) |
| `CHATBOT_AUTOSTART` | Optional | `server.js` | Set `"false"` to disable spawning Python chatbot on backend start |
| `JITSI_DOMAIN` | Optional (default `meet.jit.si`) | `callController.js` | Jitsi Meet host for staff-student video calls |

### Frontend (`frontend/.env`)
| Variable | Required | Used In | Purpose |
| --- | --- | --- | --- |
| `VITE_API_URL` | Required | `api.js`, `socket.js`, `Chatbot.jsx`, `GuestEntry.jsx`, `StudentDashboard.jsx`, `StaffDashboard.jsx` | Backend API base URL (e.g., `http://localhost:5000/api`) |
| `VITE_VAPID_PUBLIC_KEY` | Optional | `services/notifications.js`, `services/push.js` | Browser PushManager subscription key |

### Chatbot (`Chatbot/`)
- Reads `MONGO_URI` from `../backend/.env` via `python-dotenv`.
- Reads `PORT` from environment (defaults to `8005`).
- Hardcodes `OLLAMA_URL = "http://localhost:11434/api/chat"` and `MODEL_NAME = "tinyllama:latest"`.

---

## 4. Feature Matrix (Implemented vs. Partial vs. Unused)

| Feature | Status | Implementation Verification |
| --- | --- | --- |
| **Auth (Signup / Login / Profile)** | Implemented | `authController.js`, `Login.jsx`, `Signup.jsx`, `Profile.jsx`. JWT stored in `localStorage`. |
| **Token Blacklist Logout** | Partially wired | Backend `POST /api/auth/logout` blacklists tokens in `TokenBlacklist`, and `services/auth.js` exports `logoutUser()`, **but** `Navbar.jsx` and `DashboardSidebar.jsx` only clear `localStorage` without calling `logoutUser()`. |
| **Student Queue Join / Cancel / Track** | Implemented | `studentController.js` + `StudentDashboard.jsx` + Socket.IO real-time updates. |
| **Step Away (Hold) & Resume** | Implemented | `POST /api/student/toggle-hold` toggles `waiting` <-> `hold`; staff `callNextTicket` skips `hold` tickets. |
| **No-Show & 5-Minute Grace Restore** | Implemented | Staff marks `no-show` after 5-min arrival window; student gets 5-min countdown to call `POST /api/student/restore-ticket`. |
| **Emergency Priority Requests** | Implemented (with minor bugs) | Student uploads proof (`Multer`), staff approves/rejects/starts/ends emergency; approval creates/upgrades ticket to `priority: 2` (`E001`). **Bug:** `emergencyController.js` populates `student` with `"name email"` instead of `"fullName email"`. |
| **Appointments Booking & Staff View** | Implemented (check-in UI missing) | Students book/cancel slots (`10:00`–`15:30`, max 3/slot); staff views by date. Backend has `POST /api/appointments/check-in/:id` for priority-1 check-in, **but no frontend button calls it**. |
| **Guest QR Entry & Live Ticket** | Implemented | Staff generates daily `StaffQr` -> Guest scans `/#/guest/entry/:qrId` -> creates 5-min one-time `QrSession` -> joins queue -> live tracking on `/#/guest/ticket`. |
| **Staff Notes, Transfer & Broadcast** | Implemented | Internal ticket notes, cross-department transfer with position (`End`, `1st`, `2nd`), and department-wide Socket.IO broadcast announcements. |
| **Staff–Student Video Calls** | Implemented | `callController.js` + `CallSession` model + Jitsi iframe in `VideoCallModal.jsx` + Socket.IO signaling (`incoming_call`, `call_accepted`, `call_rejected`, `call_ended`). |
| **Student Self-Service Helpdesk** | Implemented | `supportController.js` + `SupportRequest` model + `StudentHelpdesk.jsx` + Staff Helpdesk tab + real-time Socket.IO notifications. |
| **Feedback & AI Sentiment** | Implemented (with field mismatch) | `FeedbackPrompt.jsx` (Socket-triggered) and `FeedbackModal.jsx` (History tab) submit to `POST /api/student/feedback`. Backend calls Chatbot `/analyze-sentiment`. **Gap:** `submitFeedback` ignores `rating` from request body (always defaults to `5` in schema). |
| **Admin Departments, Staff Assignment, Analytics, Load Balancing, Audit Logs** | Implemented | Full CRUD for departments, staff assignment, Recharts analytics, predictive staffing spikes, load-balancing suggestions, and `AuditLog` tracking. |
| **AI Chatbot (`/chat`)** | Implemented (Analytics module unwired) | Hybrid keyword routing (`TICKET`, `DEPARTMENTS`, dept lookup, keyword RAG + Ollama). `Chatbot/analytics/` is fully written but **not imported or called** in `Chatbot/main.py`. |
| **Web Push Notifications** | Partially wired | Backend `utils/push.js` sends push on `callNextTicket`; `public/sw.js` handles push events. **Gaps:** No frontend UI triggers `subscribeToPush()`, `notifications.js` references `/service-worker.js` instead of `/sw.js`, and `/api/notifications/subscribe` uses `protect` middleware (blocking guests). |
| **CampusMap (`components/student/CampusMap.jsx`)** | Unused / Unmounted | Implemented component displaying department heat pins, but not imported in `StudentDashboard.jsx` or anywhere else. |
| **Queue Runner Mini-Game** | Implemented | Playable canvas/React mini-game in `StudentDashboard` (`activeTab === "game"`), awards client-side `Patient Pro` badge at score >= 50. |
| **FloatingBlueBall / NetworkBackground** | Unused | Present in `frontend/src/components/` but not imported in `App.jsx` or pages. |

---

## 5. Known Technical Limitations, Bugs & Security Risks (Audit Findings)

1. **Public Admin/Staff Self-Signup Risk (`backend/controllers/authController.js`)**: `POST /api/auth/signup` accepts `role` directly from `req.body` (`role: role || "student"`). Although `Signup.jsx` only shows `student` and `staff`, a direct API call can register an `admin` account.
2. **Logout Does Not Invalidate JWT on Frontend**: `Navbar.jsx` and `DashboardSidebar.jsx` clear `localStorage` without calling `POST /api/auth/logout`, leaving issued 30-day tokens un-blacklisted.
3. **Emergency Student Name Populate Bug (`backend/controllers/emergencyController.js`)**: `getPendingEmergencies` and `getAllEmergencies` call `.populate("student", "name email")`, whereas `User` defines `fullName`. Staff emergency cards display blank student names (`e.student?.name`).
4. **Crowd Status Contract Mismatch (`StudentDashboard.jsx` vs `crowdStatus.service.js`)**:
   - Backend returns `{ queueLength, crowdLevel: "GREEN" | "YELLOW" | "RED", estimatedWaitTime }`.
   - `StudentDashboard.jsx` checks `crowdStatus.waitingCount` (undefined) and compares `crowdStatus.crowdLevel` against `"Quiet"` / `"Busy"` instead of `"GREEN"` / `"YELLOW"` / `"RED"`.
   - `GET /api/student/departments` does not include `crowdLevel`, yet the Join Queue cards inspect `dept.crowdLevel` (`"High"` / `"Moderate"`).
5. **Admin Feedback Hardcoded Relative Fetch (`AdminDashboard.jsx`)**: `fetchFeedback()` uses raw `fetch("/api/admin/feedback")` instead of the configured `api` Axios instance (`VITE_API_URL`), which breaks in production deployments where frontend (Netlify) and backend (Render) are on different origins.
6. **Student Arrival Window Missing `calledAt` (`studentController.js`)**: `getMyActiveTicket` does not return `calledAt` or `priority` in its JSON payload, so the 5-minute arrival countdown (`ticketInfo.calledAt`) and Emergency Priority badge (`ticketInfo.priority === 2`) in `StudentDashboard.jsx` do not activate.
7. **Feedback Rating Not Persisted (`studentController.js`)**: `FeedbackPrompt.jsx` sends `rating`, but `submitFeedback` only destructures `{ ticketId, options, comment }`, so every record defaults to `rating: 5`.
8. **Guest Info Not Persisted in Schema (`Ticket.js` vs `guestController.js`)**: `guestJoinQueue` passes `guestInfo: { name, phone }` to `Ticket.create()`, but `ticketSchema` does not define `guestInfo`, so Mongoose strips it in strict mode.
9. **Ticket Number Collisions (`studentController.js`, `guestController.js`, `appointmentController.js`)**: Ticket numbers (`A001`, `APP001`) are generated from `waitingCount + 1`, which can repeat numbers as tickets complete.
10. **Upload Directory Not Auto-Created (`uploadEmergency.js`)**: Multer writes to `backend/uploads/emergency_proofs` without `fs.mkdirSync(..., { recursive: true })`; fresh deployments without that folder will fail file uploads.
11. **Dead Top-Level JSX in `frontend/src/main.jsx`**: Lines 15–26 contain an unused `<nav>` JSX expression statement after `ReactDOM.createRoot(...).render(...)`.
12. **Unwired Chatbot Analytics Module**: `Chatbot/analytics/` (`AnalyticsHandler`) is not imported in `Chatbot/main.py`, and `respnse_formatter.py` has a typo in its filename.
13. **Web Push Service Worker Path & Auth Mismatch**: `frontend/src/services/notifications.js` registers `/service-worker.js` while `public/` contains `sw.js`; `notificationRoutes.js` protects `/subscribe` with `protect`, blocking guests.
14. **Role-Check Gaps on Some Staff Routes**: `addTicketNote`, `transferTicket`, `getTicketDetails`, and `getTransferDepartments` in `staffController.js` rely on `protect` without checking `req.user.role === "staff"`.

---

## 6. Baseline Verification Results

Commands executed on **2026-12-23** against commit `40a5c0a`:

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Frontend Build | `cd frontend && npm run build` | **PASS** (exit 0) | Built 2,867 modules in 1m 18s (`vite v7.3.0`). |
| Frontend Lint | `cd frontend && npm run lint` | **FAIL** (exit 1) | **8 pre-existing issues** (7 errors, 1 warning) — see below. |
| Backend Syntax | `node --check backend/server.js` | **PASS** (exit 0) | Node `v24.20.0`. No test/lint scripts in `backend/package.json`. |
| Chatbot Syntax | `python -m py_compile Chatbot/main.py Chatbot/analytics/*.py` | **PASS** (exit 0) | Python `3.14.7`. No test suite in `Chatbot/`. |

### Pre-Existing Frontend ESLint Errors (Baseline)
1. `frontend/src/components/ThemeToggle.jsx:6` — `react-refresh/only-export-components` (exports `setTheme`).
2. `frontend/src/components/student/QueueRunner.jsx:2` — `no-unused-vars` (`motion`).
3. `frontend/src/components/student/QueueRunner.jsx:52` — `no-unused-vars` (`deltaTime`).
4. `frontend/src/components/student/QueueRunner.jsx:108` — warning `react-hooks/exhaustive-deps` (missing `playerY`).
5. `frontend/src/pages/admin/AdminDashboard.jsx:2` — `no-unused-vars` (`motion`).
6. `frontend/src/pages/staff/StaffDashboard.jsx:2` — `no-unused-vars` (`motion`).
7. `frontend/src/pages/student/StudentDashboard.jsx:2` — `no-unused-vars` (`motion`).
8. `frontend/src/pages/student/StudentDashboard.jsx:435` — `react-hooks/set-state-in-effect` (`setArrivalTimeLeft(0)` inside `useEffect`).

---

## 7. Critical Regression Test Checklist

Before shipping any future change, verify these core user journeys end-to-end:
1. **Authentication & RBAC**: Signup (student/staff), Login, role-based redirect (`/student`, `/staff`, `/admin`), `ProtectedRoute` enforcement, Profile update.
2. **Student Queue Lifecycle**: Join queue -> real-time position & serving display -> Step Away (`hold`) & I'm Back (`waiting`) -> Call Next -> Arrival window -> Complete -> Feedback prompt & submission.
3. **No-Show & Grace Restore**: Staff marks no-show (after 5-min window) -> Student sees 5-min banner -> Restore ticket returns student to `waiting`.
4. **Emergency Workflow**: Student submits emergency with proof -> Staff receives Socket alert -> Approve upgrades/creates `E001` priority-2 ticket -> Call/Start -> Resolve clears `emergencyActive`.
5. **Staff Operations**: Multi-staff concurrent `serving` tickets, internal notes, cross-department transfer (position End/1st/2nd), pause/resume queue, increase queue limit, department broadcast.
6. **Guest QR Flow**: Staff generates daily QR -> Guest scans `/#/guest/entry/:qrId` -> redirects to `/#/guest/join/:sessionToken` -> joins queue -> live updates & cancel on `/#/guest/ticket`.
7. **Appointments & Helpdesk**: Student books/cancels slot; Staff filters appointments by date; Student submits support request; Staff updates status/response with real-time student notification.
8. **Video Calls**: Staff initiates call for active student ticket -> Student receives incoming call modal -> Accept opens Jitsi room -> End/Complete terminates call for both.
9. **Admin Operations**: Create/edit/delete department (auto-creates/deletes `Queue`), assign staff, real-time analytics refresh (`update_analytics`), load-balancing suggestions, audit logs.
10. **AI Chatbot**: Query ticket status (logged-in student & guest), list departments, general knowledge query (with and without Ollama running).
11. **CampusFlow Phases 1–9 & Frontend Design System**: Service Request Tracking (`CF-YYYY-NNNNNN`, history, transfers), Unified Campus Service Directory, Smart Document Readiness (private storage & verification), Live Service Availability (schedules & Socket.IO sync), Context-Aware AI Assistant, Smart Department Routing, Service Intelligence & Predictive Analytics, isolated Demo Mode (`DEMO_MODE=true`, see `DEMO_PRESENTATION_GUIDE.md`), and the Light/Dark Glassmorphism + Motion Design System (see `FRONTEND_DESIGN_SYSTEM.md` & `FRONTEND_QA_REPORT.md`).
