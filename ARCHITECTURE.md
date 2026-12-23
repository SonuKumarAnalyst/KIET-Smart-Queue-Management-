# KIET Smart Queue — System Architecture

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend (React 19 + Vite + Tailwind v4)"]
        UI["Pages & Dashboards\n(Home, Auth, Student, Staff, Admin, Guest)"]
        API["Axios Client\n(services/api.js)"]
        SOCK["Socket.IO Client\n(services/socket.js)"]
        SW["Service Worker\n(public/sw.js)"]
    end

    subgraph Backend["Backend (Node.js + Express 5 + Socket.IO 4)"]
        REST["REST Routers (/api/*)"]
        AUTH["protect Middleware\n(JWT + TokenBlacklist)"]
        CTRL["Controllers & Services\n(crowdStatus, email, push, queueUtils)"]
        IO["Socket.IO Server\n(department / user / ticket / admin rooms)"]
        STATIC["/uploads Static Files"]
    end

    subgraph AI["AI Service (Python + FastAPI :8005)"]
        FAST["FastAPI App\n(/chat, /analyze-sentiment)"]
        RAG["Keyword RAG\n(Knowledge.txt)"]
        OLLAMA["Local Ollama\n(tinyllama:latest)"]
    end

    subgraph Data["Persistence & External Services"]
        MONGO[("MongoDB\n(Mongoose + Motor)")]
        SMTP["Gmail SMTP\n(Nodemailer)"]
        VAPID["Web Push\n(VAPID)"]
        JITSI["Jitsi Meet\n(meet.jit.si iframe)"]
    end

    UI --> API --> REST
    REST --> AUTH --> CTRL
    UI <--> SOCK <--> IO
    CTRL --> IO
    CTRL <--> MONGO
    CTRL --> SMTP
    CTRL --> VAPID --> SW
    CTRL <--> FAST
    FAST <--> MONGO
    FAST --> RAG
    FAST --> OLLAMA
    UI -.-> JITSI
    UI -.-> STATIC
```

---

## 2. Frontend Architecture

### Routing & Layout (`frontend/src/App.jsx`, `frontend/src/main.jsx`)
- Uses **`HashRouter`** (`/#/...`) so deep links (including guest QR URLs) work reliably on static hosting (Netlify).
- All page components are code-split via `React.lazy()` and wrapped in `<Suspense>`.
- `Layout` inspects `location.pathname` to conditionally render chrome:
  - **Public pages (`/`, `/about`)**: `Navbar`, `Chatbot`, and `Footer` (Home only).
  - **Auth (`/login`, `/signup`) & Guest (`/guest/*`)**: Floating `ThemeToggle`, no `Navbar`/`Footer`/`Chatbot`.
  - **Dashboards (`/student`, `/staff`, `/admin`, `/profile`)**: `DashboardSidebar` (mobile drawer + fixed desktop sidebar), `FeedbackPrompt` overlay, and `Chatbot` (on Student/Profile only; hidden on Staff/Admin).
  - **Global overlays**: `SmoothScroll` (Lenis), `VideoCallModal` (Jitsi + Socket signaling), `Toaster` (`react-hot-toast`).

### Route Map
| Path | Component | Access |
| --- | --- | --- |
| `/` | `Home` | Public |
| `/about` | `About` | Public |
| `/login`, `/signup` | `Login`, `Signup` | Public |
| `/guest/entry/:qrId` | `GuestEntry` | Public (QR landing) |
| `/guest/join`, `/guest/join/:sessionToken` | `GuestJoin` | Public (QR session) |
| `/guest/ticket` | `GuestTicket` | Public (`x-guest-token`) |
| `/student` | `StudentDashboard` | `ProtectedRoute(["student"])` + `ErrorBoundary` |
| `/staff` | `StaffDashboard` | `ProtectedRoute(["staff"])` |
| `/staff/qr-scanner` | `StaffDashboard (initialTab="qr")` | `ProtectedRoute(["staff"])` |
| `/admin` | `AdminDashboard` | `ProtectedRoute(["admin"])` |
| `/profile` | `Profile` | `ProtectedRoute(["student", "staff", "admin"])` |

### Styling & Theme System (`frontend/src/index.css`)
- **Tailwind CSS v4** (`@import "tailwindcss";`) with custom `@theme` tokens.
- **Dark-first theming** controlled via `html.dark` class (bootstrapped synchronously in `index.html` before React mounts to prevent theme flash; persisted in `localStorage.theme`).
- Semantic CSS variables (`--bg-primary`, `--surface-card`, `--accent-primary`, `--text-primary`, `--border-color`, etc.) switch between KIET dark navy/orange (`#07111F` / `#F36B2B`) and light white/blue (`#FFFFFF` / `#1677FF`).

### State & API Layer
- No Redux/Context store — state is managed locally per dashboard/component with `localStorage` storing `token`, `role`, `user`, `guestToken`, and `theme`.
- `services/api.js` attaches `Authorization: Bearer <token>` via an Axios request interceptor.
- `services/socket.js` exports a single shared `socket.io-client` instance (`transports: ["websocket"]`).

---

## 3. Backend Architecture

### Express Pipeline (`backend/server.js`)
1. `dotenv.config()` + `initWebPush()` (non-fatal if VAPID keys are missing).
2. Strict CORS allowlist (`localhost:5173`, `localhost:5174`, `FRONTEND_BASE_URL`, Render production URLs) with `credentials: true` and allowed headers `Content-Type`, `Authorization`, `x-guest-token`.
3. `morgan("dev")` request logger + `express.json()` body parser.
4. 11 API routers mounted under `/api/*` + static serving of `/uploads`.
5. `connectDB()` connects Mongoose to `MONGO_URI`.
6. Single `http.createServer(app)` shared by Express and Socket.IO (`export { io }`).
7. On startup, if `CHATBOT_AUTOSTART !== "false"` and `CHATBOT_URL` is unset, spawns `Chatbot/main.py` as a child process.

### Authentication & Authorization Flow
1. **Signup/Login**: Passwords hashed with `bcryptjs` (salt rounds: 10). Login issues a **30-day JWT** containing `{ id, role }`.
2. **Request Verification (`protect`)**: Extracts Bearer token -> checks `TokenBlacklist` collection -> verifies signature with `JWT_SECRET` -> attaches `req.user = decoded`.
3. **RBAC**: Checked inside individual controllers (`req.user.role === "admin" | "staff" | "student"`).
4. **Guest Auth**: Unauthenticated routes use a UUID `x-guest-token` header generated on join and stored in the guest's `localStorage`.

---

## 4. Database Schema & Entity Relationships

```mermaid
erDiagram
    User ||--o{ Ticket : "joins (user) / serves (servedBy)"
    User ||--o{ Appointment : "books"
    User ||--o{ Emergency : "requests"
    User ||--o{ Feedback : "submits"
    User ||--o{ SupportRequest : "creates / resolves"
    User ||--o{ AuditLog : "performs"
    User }o--o| Department : "assigned to"

    Department ||--|| Queue : "has one"
    Department ||--o{ Appointment : "hosts"
    Department ||--o{ Emergency : "receives"
    Department ||--o{ StaffQr : "generates daily"
    Department ||--o{ QrSession : "issues 5m session"
    Department ||--o{ SupportRequest : "handles"

    Queue ||--o{ Ticket : "contains"
    Ticket ||--o| Feedback : "rated by (unique)"
    Ticket ||--o{ CallSession : "video calls"
    Ticket }o--o| Appointment : "checked-in from"
    Ticket }o--o| Emergency : "escalated from"
```

### Collections Summary (14 Models)
- **`User`**: `fullName`, `email` (unique), `password` (hashed), `role` (`student|staff|admin`), `department` (ref `Department`).
- **`Department`**: `name` (unique), `description`, `isActive`, `createdBy`, `staff[]`, `services[{ name, shortDescription, detailedDescription, category, requiredDocuments[], eligibility, instructions[], estimatedDuration, location, operatingHours, contactInfo, isActive, supportsDigitalRequest, supportCategory, supportsAppointment, updatedBy }]`, `location{ x, y }`. Indexed on `{ "services._id": 1 }`.
- **`Queue`**: `department` (unique ref), `isOpen`, `maxTickets`, `currentTicket`, `averageServiceTime`, `isPaused`, `pauseMessage`, `emergencyActive`, `emergencyReason`.
- **`Ticket`**: `ticketNumber`, `queue`, `user`, `isGuest`, `guestToken` (indexed), `serviceName`, `serviceDuration`, `priority` (`0=Normal`, `1=Appointment`, `2=Emergency`, `>=10` transfer 1st), `appointment`, `emergency`, `source` (`app|qr|staff`), `status` (`waiting|serving|completed|no-show|hold`), `holdAt`, `noShowAt`, `servedBy`, `calledAt`, `servedAt`, `notes[]`, `transferHistory[]`. Indexes: `{ queue: 1, createdAt: 1 }`, `{ status: 1 }`.
- **`Appointment`**: `user`, `department`, `appointmentDate`, `timeSlot`, `status` (`booked|checked-in|cancelled|missed`), `purpose`. Unique index: `{ user: 1, department: 1, appointmentDate: 1 }`.
- **`Emergency`**: `department`, `student`, `status` (`pending|approved|active|rejected|resolved`), `note`, `reason`, `proof` (file URL path).
- **`Feedback`**: `ticket` (unique), `student`, `department`, `rating` (1–5, default 5), `options[]` (min 1), `comment` (max 200), `sentiment` (`positive|neutral|negative`).
- **`SupportRequest`**: `referenceId` (sparse unique `CF-YYYY-NNNNNN`), `student`, `department`, `serviceId`, `serviceName`, `category`, `subject`, `description`, `status` (`open|in-progress|resolved|visit-required|closed`), `staffResponse`, `resolvedBy`, `respondedAt`, `responses[]`, `activityHistory[]`, `submittedDocuments[{ requirementId, documentName, mandatory, requiresVerification, storageKey, originalName, mimeType, sizeBytes, status (pending|verified|rejected), rejectionReason, verifiedBy, verifiedByName, verifiedAt, verificationHistory[], uploadedAt }]`, `lastActivityAt`. Private files live in `backend/private_storage/documents/` via `documentStorage.service.js` (isolated for S3/GCS/R2 migration on ephemeral hosts).
- **`CallSession`**: `ticket`, `student`, `staff`, `department`, `roomName` (unique), `domain`, `status` (`ringing|active|accepted|rejected|ended`), `startedAt`, `acceptedAt`, `endedAt`, `expiresAt` (TTL 2h).
- **`StaffQr`**: `department`, `qrId` (unique), `validDate` (TTL end-of-day), `isActive`.
- **`QrSession`**: `department`, `token` (unique), `expiresAt` (TTL 5m), `isUsed`.
- **`PushSubscription`**: `userId`, `role`, `subscription`.
- **`TokenBlacklist`**: `token`, `expiresAt` (TTL matches JWT expiry).
- **`AuditLog`**: `action`, `performedBy`, `details`, `targetId`, `ipAddress`, `createdAt`.

---

## 5. Real-Time Event Architecture (Socket.IO)

### Rooms
| Room Pattern | Joined By | Triggered By Client Event | Server Authorization |
| --- | --- | --- | --- |
| `department_<departmentId>` | Staff of dept, Students/Guests in dept | `join_department(departmentId)` | Public/authenticated queue updates |
| `services_directory` | Students / public viewing Campus Services | `join_services_directory()` | Safe non-sensitive `service_availability_updated` broadcasts |
| `support_dept_<departmentId>` | Staff of dept (private support events) | `join_support_department()` | Verified `socket.user.role === "staff"` & server-derived `department` |
| `user_<userId>` | Logged-in Student or Staff | `join_user(userId)` | Verified `socket.user.id === userId` |
| `ticket_<ticketId>` | Student or Guest holding active ticket | `join_ticket(ticketId)` | Active ticket tracking |
| `admin_room` | Admin Analytics view | `join_admin()` | Verified `socket.user.role === "admin"` |

### Server-to-Client Events
| Event | Target Room(s) | Emitted By | Consumer(s) |
| --- | --- | --- | --- |
| `ticket_joined` | `department_<id>` | `joinQueue`, `guestJoinQueue`, `checkInAppointment`, `approveEmergency` | StaffDashboard, StudentDashboard |
| `ticket_called` | `department_<id>` | `callNextTicket` | StaffDashboard, StudentDashboard, GuestTicket |
| `ticket_completed` | `department_<id>` | `completeTicket` | StaffDashboard, StudentDashboard, GuestTicket |
| `ticket_cancelled` | `department_<id>` | `cancelQueue`, `guestCancelTicket` | StaffDashboard, StudentDashboard |
| `ticket_no_show` | `department_<id>` | `markNoShow` | StaffDashboard |
| `you_marked_no_show` | `user_<id>` | `markNoShow` | StudentDashboard (starts 5-min grace countdown) |
| `ticket_hold_toggled` | `department_<id>`, `user_<id>`, `ticket_<id>` | `toggleHoldStatus` | StaffDashboard, StudentDashboard |
| `ticket_transferred_out` / `ticket_transferred_in` | `department_<from>` / `department_<to>` | `transferTicket` | StaffDashboard |
| `ticket_transferred` | `user_<id>`, `ticket_<id>` | `transferTicket` | StudentDashboard, GuestTicket |
| `queue_status_changed` | `department_<id>` | `toggleQueueStatus`, `increaseQueueLimit`, `guestCancelTicket` | StudentDashboard |
| `queue_limit_updated` | `department_<id>` | `setQueueLimit` | Department clients |
| `queue_pause_toggled` | `department_<id>` | `togglePauseQueue` | StaffDashboard, StudentDashboard |
| `queue_crowd_updated` | `department_<id>` | `callNextTicket`, `completeTicket` | Department clients |
| `broadcast` | `department_<id>` | `sendDepartmentBroadcast` | StudentDashboard (toast announcement) |
| `emergency_requested` | `department_<id>` | `requestEmergency` | StaffDashboard (count + browser notification) |
| `emergency_approved` / `emergency_rejected` | `user_<id>` | `approveEmergency` / `rejectEmergency` | StudentDashboard |
| `emergency_started` / `emergency_ended` | `department_<id>` | `startEmergency`, `endEmergency`, `callNextTicket`, `completeTicket`, `markNoShow` | StaffDashboard, StudentDashboard, GuestTicket |
| `emergency_your_turn` / `emergency_served` | `user_<id>` | `startEmergency`, `endEmergency`, `callNextTicket`, `completeTicket` | StudentDashboard, GuestTicket |
| `show_feedback_prompt` | `user_<id>` | `completeTicket` | FeedbackPrompt |
| `support_request_created` | `support_dept_<id>` | `createSupportRequest` | StaffDashboard |
| `support_request_updated` | `user_<id>`, `support_dept_<id>` | `updateSupportRequest`, `transferSupportRequest` | StudentHelpdesk, StaffDashboard |
| `support_request_transferred` | `user_<id>`, `admin_room` | `transferSupportRequest` | StudentHelpdesk, Admin oversight |
| `support_request_transferred_in` / `support_request_transferred_out` | `support_dept_<toId>` / `support_dept_<fromId>` | `transferSupportRequest` | StaffDashboard (live queue sync + source removal) |
| `incoming_call` | `user_<studentId>` | `startVideoCall` | VideoCallModal |
| `call_accepted` | `user_<staffId>` | `acceptVideoCall` | VideoCallModal |
| `call_rejected` / `call_ended` | `user_<studentId>`, `user_<staffId>` | `rejectVideoCall`, `endVideoCall`, `completeTicket` | VideoCallModal |
| `update_analytics` | `admin_room` | `joinQueue`, `cancelQueue`, `callNextTicket`, `completeTicket`, `markNoShow` | AdminAnalytics |

---

## 6. AI Assistant Architecture (`Chatbot/` + `backend/controllers/chatbotController.js`)

1. **Authenticated Request Flow**: Frontend `Chatbot.jsx` -> `POST /api/chatbot/query` (via `api` Axios client with Bearer JWT or `x-guest-token`) -> `chatbotController.js` -> `POST ${CHATBOT_URL}/chat` (`Chatbot/main.py`).
2. **Backend-Enforced Identity & Context Assembly (`chatbotController.js`)**:
   - Verifies Bearer JWT + `TokenBlacklist` (never trusts client-supplied `userId` or `role`) and applies per-session rate limiting (25 requests / 60s).
   - Fetches strictly scoped live context from MongoDB:
     - Active `departments[]` and `campusServices[]` (serialized via `serializeService`, including `documentRequirements`, `instructions`, and computed `liveAvailability` — zero internal staff IDs or audit history).
     - `studentRequests[]` (strictly filtered by `student: identity.userId` for authenticated students; latest 8 requests with `referenceId`, `subject`, `status`, `latestStaffResponse`, and document verification statuses — never file contents or `storageKey`).
     - `activeTicket` (strictly for the owning student or matching `guestToken`).
   - Passes `{ question, userId, sessionKey, role, reset, context }` to FastAPI with `AbortSignal.timeout(CHATBOT_TIMEOUT_MS)` (default 12s). If FastAPI is unreachable, `buildOfflineFallback()` returns a grounded Node-side response using the fetched live context.
3. **Grounded RAG, Memory Isolation & Safe Prompting (`Chatbot/main.py`)**:
   - **Session Isolation**: `conversation_memory` (rolling window) and `session_focus` (`last_service_id`, `last_request_ref`) are keyed strictly by server-derived `sessionKey` and cleared on `reset: true`.
   - **Structured Grounded Intents**: Handles support request tracking (`CF-YYYY-NNNNNN`, status, staff replies, rejected/pending documents), active queue ticket checks, department/service discovery, document requirements, live availability (honestly reporting `"Availability not updated"` when unconfigured), and follow-up resolution.
   - **Safe RAG & Ollama Integration**: Retrieves relevant chunks from `Chatbot/Knowledge.txt` (campus workflows & FAQs) plus live service summaries, wraps them in `<untrusted_context>` delimiters with anti-prompt-injection instructions, and queries Ollama (`OLLAMA_URL`, `OLLAMA_MODEL` env-configurable, default `tinyllama:latest`, `OLLAMA_TIMEOUT` default 10s). Falls back gracefully to retrieved facts when Ollama is unavailable.
   - **Empathetic Escalation**: Detects frustration/urgency, surfaces empathetic guidance and a Support Request action (`escalated: true`), and never auto-modifies request priority or emergency status.
   - **Structured Actions & Sources**: Returns `{ answer, sources, actions, options, escalated }`; `Chatbot.jsx` renders source badges and clickable navigation buttons (`campusflow-navigate` event + React Router) without allowing the LLM to execute privileged mutations.
4. **Sentiment Analysis (`/analyze-sentiment`)**: Preserved for `studentController.submitFeedback` when comment length > 5. Classifies comments as `positive`, `negative`, or `neutral` (defaults to `neutral` on error/timeout).
5. **Smart Department Routing (`backend/services/routing.service.js`)**: Deterministic, explainable scoring engine evaluating active `Department` & `Department.services[]` (exact service/category match, keyword & campus-synonym overlap, department description relevance, and live availability signal). Used by `POST /api/support/routing/recommend` (StudentHelpdesk form) and injected as `context.routingSuggestion` into the AI Campus Assistant (`chatbotController.js` & `Chatbot/main.py`). Low-confidence queries return `lowConfidence: true` without forcing selection.
6. **Service Intelligence & Predictive Analytics (`backend/services/intelligence.service.js`, `backend/controllers/intelligenceController.js`, `backend/routes/intelligenceRoutes.js`)**: Read-only MongoDB aggregation engine powering `/api/admin/intelligence/*` (institution-wide) and `/api/staff/intelligence/*` (strictly department-scoped). Computes executive KPIs with prior-period comparisons, demand trends (`Asia/Kolkata`), department/service performance & ageing bottlenecks, live vs. historical queue intelligence, staff workload distribution, 7-day moving-average + day-of-week directional forecasts (guarded by >= 7 active days & >= 10 requests), advisory operational recommendations, and PII-free formula-safe CSV exports.
7. **Demo Mode & Data Isolation (`backend/utils/demoMode.js`, `backend/services/demoSeed.service.js`, `backend/scripts/seedDemoData.js`)**: Disabled by default (`DEMO_MODE=true` required). Demo users receive `isDemo: true` in their signed JWT and all core queries (`User`, `Department`, `Queue`, `SupportRequest`, `Ticket`, `AuditLog`) enforce `getDemoScopeFilter(isDemo)` on the backend so demo and production data never mix. Includes idempotent CLI (`demo:seed`, `demo:reset`, `demo:reseed`) and Admin API controls.
8. **Unwired Analytics Engine (`Chatbot/analytics/`)**: Retained intact for optional future chatbot analytics wiring.
