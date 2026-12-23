<div align="center">

<img src="frontend/public/assets/kiet-university-logo.jpg" alt="KIET Deemed to be University" height="68" />

# KIET CampusFlow

### Unified Campus Service Management Platform

**Discover. Prepare. Access. Track.**

A full-stack digital campus operations platform built for **KIET Deemed to be University, Ghaziabad**—unifying department service discovery, document readiness checklists, live service availability, real-time digital queues, smart-routed support requests, context-aware AI assistance, and administrative service intelligence.

<p>
  <a href="https://kietsmartqueue.netlify.app/">
    <img src="https://img.shields.io/badge/Live_Platform-KIET_CampusFlow-F36621?style=for-the-badge&labelColor=02324D" alt="Live Platform" />
  </a>
  <a href="./ARCHITECTURE.md">
    <img src="https://img.shields.io/badge/Architecture-System_Design-02324D?style=for-the-badge&labelColor=01263A" alt="Architecture" />
  </a>
  <a href="./API_REFERENCE.md">
    <img src="https://img.shields.io/badge/API-REST_%26_Socket.IO-02324D?style=for-the-badge&labelColor=01263A" alt="API Reference" />
  </a>
</p>

<p>
  <img src="https://img.shields.io/badge/React-19.2-61DAFB?style=flat-square&logo=react&logoColor=000000" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-7.2-646CFF?style=flat-square&logo=vite&logoColor=ffffff" alt="Vite 7" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4.1-06B6D4?style=flat-square&logo=tailwindcss&logoColor=ffffff" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Framer_Motion-12-0055FF?style=flat-square&logo=framer&logoColor=ffffff" alt="Framer Motion" />
  <img src="https://img.shields.io/badge/Node.js-Express_5-339933?style=flat-square&logo=nodedotjs&logoColor=ffffff" alt="Node.js & Express 5" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose_9-47A248?style=flat-square&logo=mongodb&logoColor=ffffff" alt="MongoDB & Mongoose 9" />
  <img src="https://img.shields.io/badge/Socket.IO-4.8-010101?style=flat-square&logo=socketdotio&logoColor=ffffff" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/FastAPI-Python_RAG-009688?style=flat-square&logo=fastapi&logoColor=ffffff" alt="FastAPI" />
</p>

<p>
  <a href="#project-overview">Overview</a> •
  <a href="#application-preview">Screenshots</a> •
  <a href="#core-features">Features</a> •
  <a href="#technology-stack">Tech Stack</a> •
  <a href="#architecture-overview">Architecture</a> •
  <a href="#installation-and-local-setup">Local Setup</a> •
  <a href="#api-overview">API</a> •
  <a href="#security-and-privacy">Security</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#project-team">Team</a>
</p>

</div>

---

## Project Overview

University administrative offices—such as Examination, Accounts & Finance, Academic Administration, Library, Training & Placement, and Student Welfare—frequently operate through disconnected physical counters. Students often visit multiple desks without knowing which office handles an issue, whether a counter is open, or which supporting documents are mandatory, leading to avoidable waiting lines and repeated visits.

**KIET CampusFlow** is designed to address this operational fragmentation through a single role-based platform:

- **For Students & Campus Visitors:** Discover active services across departments, check live counter availability and operating schedules, prepare mandatory documents with interactive readiness checklists, submit and track smart-routed digital service requests (`CF-YYYY-NNNNNN`), join real-time digital queues remotely (or via walk-in Guest QR), and query a context-aware AI Campus Assistant.
- **For Department Staff:** Run live counter operations (`Call Next`, multi-counter serving, `Step Away` holds, `No-Show` grace handling, video consultations, and QR generation), verify or reject uploaded student documents with structured feedback, respond to department requests, reassign misrouted tickets across departments with preserved audit trails, and broadcast live service availability updates.
- **For University Administrators:** Manage campus departments, service catalogs, and staff assignments; monitor cross-department bottlenecks, request ageing, queue peak hours, staff workload distribution, and 7-day directional demand forecasts through the **Service Intelligence** suite; and export PII-free operational CSV reports.

---

## Application Preview

All screenshots below are captured directly from the running **KIET CampusFlow** application (`1440×900` desktop and `390×844` mobile viewports).

### Flagship Landing Page

<p align="center">
  <img src="docs/screenshots/landing-page.png" alt="KIET CampusFlow Landing Page" width="100%" />
</p>

### Student Workspace Cockpit

<p align="center">
  <img src="docs/screenshots/student-dashboard.png" alt="Student Dashboard Cockpit" width="100%" />
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <h4 align="center">Unified Campus Services Directory</h4>
      <img src="docs/screenshots/campus-services.png" alt="Campus Services Directory" width="100%" />
      <p align="center"><sub>Search and filter department services by category, digital-request support, and live availability.</sub></p>
    </td>
    <td width="50%" valign="top">
      <h4 align="center">Service Details &amp; Document Readiness</h4>
      <img src="docs/screenshots/document-readiness.png" alt="Service Details and Document Readiness Checklist" width="100%" />
      <p align="center"><sub>Live counter status, processing duration, eligibility, and interactive mandatory document checklist.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h4 align="center">Request Tracking &amp; Document Verification</h4>
      <img src="docs/screenshots/request-tracking.png" alt="Service Request Tracking Drawer" width="100%" />
      <p align="center"><sub>Atomic <code>CF-YYYY-NNNNNN</code> tracking, private file upload status, and staff verification feedback.</sub></p>
    </td>
    <td width="50%" valign="top">
      <h4 align="center">Digital Queue Entry &amp; Hourly Traffic</h4>
      <img src="docs/screenshots/live-queue.png" alt="Join Queue and Hourly Traffic" width="100%" />
      <p align="center"><sub>Department queue selection paired with historical hourly footfall distribution and priority requests.</sub></p>
    </td>
  </tr>
</table>

### Department Staff Operations

<table>
  <tr>
    <td width="50%" valign="top">
      <h4 align="center">Live Counter Operations Centre</h4>
      <img src="docs/screenshots/staff-dashboard.png" alt="Staff Live Operations Dashboard" width="100%" />
      <p align="center"><sub>Real-time queue telemetry, active token serving, Jitsi video call launch, notes, and ticket transfers.</sub></p>
    </td>
    <td width="50%" valign="top">
      <h4 align="center">Department Request &amp; Verification Drawer</h4>
      <img src="docs/screenshots/staff-operations.png" alt="Staff Support Request Management" width="100%" />
      <p align="center"><sub>Department-scoped request handling, response history, document verification, and chronological audit timeline.</sub></p>
    </td>
  </tr>
</table>

### Administrative Control & Service Intelligence

<table>
  <tr>
    <td width="50%" valign="top">
      <h4 align="center">Enterprise Campus Control Centre</h4>
      <img src="docs/screenshots/admin-dashboard.png" alt="Admin Dashboard Control Centre" width="100%" />
      <p align="center"><sub>Department governance, automated queue provisioning, staff roster assignment, and audit logging.</sub></p>
    </td>
    <td width="50%" valign="top">
      <h4 align="center">Campus Service Intelligence &amp; Trends</h4>
      <img src="docs/screenshots/service-intelligence.png" alt="Campus Service Intelligence Dashboard" width="100%" />
      <p align="center"><sub>MongoDB-aggregated KPIs, resolution rates, daily/weekly/monthly demand curves, and PII-free CSV exports.</sub></p>
    </td>
  </tr>
</table>

### AI Campus Assistant, Dark Theme & Responsive Mobile UI

<table>
  <tr>
    <td width="50%" valign="top">
      <h4 align="center">Context-Aware AI Campus Assistant</h4>
      <img src="docs/screenshots/campus-assistant.png" alt="KIET CampusFlow AI Assistant" width="100%" />
      <p align="center"><sub>Grounded answers with source badges, owner-scoped request tracking, and one-click workflow actions.</sub></p>
    </td>
    <td width="50%" valign="top">
      <h4 align="center">Atmospheric Deep-Navy Dark Theme</h4>
      <img src="docs/screenshots/dark-theme.png" alt="Dark Theme Student Dashboard" width="100%" />
      <p align="center"><sub>Zero-flash Light and Dark themes with selective frosted glassmorphism and reduced-motion support.</sub></p>
    </td>
  </tr>
</table>

<div align="center">
  <h4>Mobile Student Experience (390×844)</h4>
  <img src="docs/screenshots/mobile-dashboard.png" alt="Mobile Student Dashboard" width="310" />
</div>

---

## Core Features

### Student Experience
- **Asymmetric Bento Cockpit:** Personalized greeting, live digital queue pass (active token, position, estimated wait, progress bar, and live counter chips), active service request pulse, campus services availability grid, and real-time department crowd check.
- **Unified Campus Service Directory:** Searchable catalog of department services with category filters, live availability filters (`Available`, `Busy`, `Limited Capacity`, `Temporarily Unavailable`, `Closed`, or `Availability not updated`), counter locations, and step-by-step instructions.
- **Smart Document Readiness:** Interactive per-service checklist distinguishing mandatory and optional documents with dynamic readiness states (`Not Started`, `In Progress`, `Ready to Submit`), private authenticated file uploads (`PDF`, `JPG`, `JPEG`, `PNG`), and staff verification status tracking (`Pending`, `Verified`, `Rejected` with reason).
- **Advanced Service Request Tracking:** Concurrency-safe human-readable reference IDs (`CF-YYYY-NNNNNN`), validated status transitions (`open`, `in-progress`, `visit-required`, `resolved`, `closed`), full staff response history, and chronological activity & transfer timelines.
- **Live Queue Controls & Appointments:** Remote queue joining (guarded automatically when a service is closed or temporarily unavailable), `Step Away` (`hold`) and `I'm Back` (`waiting`) toggles, 5-minute `No-Show` grace restoration, emergency priority requests with proof upload, 30-minute appointment slot booking, post-service feedback, and the *Queue Runner* waiting mini-game.
- **Guest QR Access:** Walk-in campus visitors can scan a department's daily QR code (`/#/guest/entry/:qrId`) to receive a 5-minute one-time session token, join the queue without registration, and track live ticket calls via `x-guest-token`.

### Department Staff Experience
- **Live Counter Operations:** Multi-staff concurrent `serving` support, priority-ordered `Call Next` (Emergency `priority: 2` → Appointment `priority: 1` → Standard `priority: 0`, automatically skipping `hold` tokens), queue pause/resume announcements, capacity adjustments, internal ticket notes, cross-department ticket transfers, department-wide broadcasts, daily QR generation, and one-click Jitsi video calls.
- **Department-Scoped Request & Document Management:** Search and filter department requests by reference ID, status, or category; post responses; verify or reject submitted student documents (kept independent of main ticket status); and reassign requests to another department via a two-step *Review & Confirm* transfer workflow with mandatory reason.
- **Service & Live Availability Controls:** Manage department services, configure structured document requirements, set operational schedules (`Asia/Kolkata` default timezone with break windows), apply manual availability overrides with expected reopening times, and inspect availability change history.
- **Department Service Intelligence:** Server-enforced department-scoped analytics covering request volume, pending workload, resolution times, queue activity, and operational recommendations.

### Administrator Experience
- **Campus Governance:** Create, edit, and remove departments (automatically provisioning or cleaning up linked `Queue` documents), assign staff rosters, review Campus Service Directory completeness across all offices, inspect staff load-balancing suggestions, and audit administrative actions via `AuditLog`.
- **Enterprise Service Intelligence:** Institution-wide and department-filtered analytics featuring Executive KPIs with prior-period comparisons, Daily/Weekly/Monthly demand curves, status/category distributions, transparent backlog bottleneck flagging, cross-department transfer pairs, separated Live vs. Historical Queue peak hours, staff workload tables, and formula-safe PII-free CSV report exports.
- **Workspace Dataset Controls:** Restricted admin-only tools (active only when `DEMO_MODE=true`) to populate, refresh, or clear isolated `isDemo: true` sandbox datasets without touching production records.

### Intelligent & Advisory Capabilities
- **Smart Department Routing (`backend/services/routing.service.js`):** Deterministic, explainable scoring engine evaluating request subject, description, category, campus domain synonyms, service metadata, and live availability. Surfaces `high`, `medium`, or `low` confidence matches with alternatives—never forcing automatic selection when confidence is low.
- **Context-Aware AI Campus Assistant (`backend/controllers/chatbotController.js` + `Chatbot/main.py`):** Node.js verifies JWT/`x-guest-token` identity on the server and injects an owner-scoped live context snapshot (active services, document requirements, live availability, routing hints, and the student's own requests/ticket) into FastAPI. FastAPI combines live context with `<untrusted_context>`-delimited RAG over `Knowledge.txt` and Ollama (`tinyllama:latest`), returning grounded answers, source pills, empathetic escalation banners, and clickable UI navigation actions—falling back gracefully to deterministic grounded answers if Ollama or FastAPI is offline.
- **Directional Demand Forecasting (`backend/services/intelligence.service.js`):** 7-day moving average weighted by bounded day-of-week seasonality over a 56-day lookback window (strictly gated behind a minimum of 7 active historical days and 10 recorded requests; never fabricated).
- **Advisory Operational Recommendations:** Threshold-based insights for aged backlogs (`>72h` / `>7d`), repeated cross-department transfers, frequent availability disruptions, peak queue hour concentration, and workload variance. All forecasts and recommendations are **strictly advisory**—they never automatically mutate queue priorities, staff assignments, or request statuses.

---

## Technology Stack

### Frontend (`frontend/`)
| Technology | Version | Purpose |
| --- | --- | --- |
| **React** | `^19.2.0` | Component UI architecture with lazy route code-splitting |
| **Vite** | `^7.2.4` | Build tool, ES module bundling, and local `/api` dev proxy |
| **Tailwind CSS** | `^4.1.18` | Utility styling with custom `@theme` tokens & Light/Dark CSS variables |
| **Framer Motion** | `^12.26.2` | Centralized motion presets, layout transitions, and reduced-motion support |
| **Recharts** | `^3.8.0` | Service Intelligence demand curves, peak-hour histograms, and forecasts |
| **React Router DOM** | `^7.11.0` | Client routing (`HashRouter` for static-host deep-link compatibility) |
| **Socket.IO Client** | `^4.8.3` | Authenticated real-time queue, availability, call, and request events |
| **Axios** | `^1.13.2` | REST client with Bearer JWT request interceptor |
| **Lucide React** | `^0.562.0` | Consistent enterprise iconography |
| **React Hot Toast & Lenis** | `^2.6.0` / `^1.3.17` | Glassmorphic toast notifications and smooth scrolling |

### Backend (`backend/`)
| Technology | Version | Purpose |
| --- | --- | --- |
| **Node.js & Express** | ESM / `^5.2.1` | REST API server, middleware pipeline, and private file streaming |
| **MongoDB & Mongoose** | `^9.0.2` | Primary document store, 15 schemas, indexes, and `$facet` aggregations |
| **Socket.IO** | `^4.8.2` | JWT-verified real-time event server with server-enforced room isolation |
| **JSON Web Token & bcryptjs** | `^9.0.3` / `^3.0.3` | Password hashing (10 salt rounds), 30-day signed JWTs, and token blacklist |
| **Multer** | `^1.4.5-lts.1` | Memory-buffered student document validation and emergency proof uploads |
| **Nodemailer & Web Push** | `^8.0.1` / `^3.6.7` | Optional Gmail SMTP notifications and VAPID push delivery |
| **QRCode** | `^1.5.4` | Daily department walk-in guest QR generation |

### AI Assistant Service (`Chatbot/`)
| Technology | Purpose |
| --- | --- |
| **Python & FastAPI (`uvicorn`)** | Microservice exposing `/chat` and `/analyze-sentiment` |
| **Ollama (`tinyllama:latest` default)** | Configurable local/hosted LLM inference (`OLLAMA_URL`, `OLLAMA_MODEL`) |
| **Contextual RAG (`Knowledge.txt`)** | Keyword-scored retrieval combined with live Node-supplied CampusFlow context |
| **Motor / PyMongo** | Async MongoDB driver dependencies |

---

## Architecture Overview

```mermaid
flowchart LR
    subgraph Browser["Client Browser (Netlify / Local)"]
        UI["React 19 + Tailwind v4 UI"]
        AX["Axios Client (Bearer JWT / x-guest-token)"]
        SC["Socket.IO Client"]
    end

    subgraph NodeBackend["Node.js + Express 5 Backend (Render / :5000)"]
        AUTH["JWT + TokenBlacklist + Demo Scope Guard"]
        API["15 REST Route Modules (/api/*)"]
        ENG["Domain Engines (Routing, Intelligence, Availability)"]
        DOC["Private Document Storage (private_storage/documents)"]
        PROXY["Chatbot Proxy & Offline Fallback"]
        IO["Socket.IO Server (Verified Rooms)"]
    end

    subgraph PythonAI["Python AI Service (Render / :8005)"]
        FAST["FastAPI (/chat & /analyze-sentiment)"]
        RAG["Knowledge.txt RAG (Prompt-Injection Guard)"]
        LLM["Ollama LLM (Configurable Model)"]
    end

    subgraph CloudData["Persistence & External Services"]
        MDB[("MongoDB Atlas (15 Mongoose Models)")]
        EXT["Jitsi Meet / Gmail SMTP / Web Push"]
    end

    UI --> AX --> AUTH --> API
    API --> ENG --> MDB
    API --> DOC
    UI <--> SC <--> IO
    API --> IO
    API --> PROXY --> FAST
    FAST --> RAG
    FAST --> LLM
    API -.-> EXT
```

### Key Architectural Flows
1. **Authentication & Authorization:** `POST /api/auth/login` verifies `bcryptjs` hashes and signs a JWT (`{ id, role, isDemo }`). The `protect` middleware validates the signature, checks `TokenBlacklist`, blocks demo tokens unless `DEMO_MODE=true`, and attaches `req.user`. Controllers enforce role (`student`, `staff`, `admin`), student ownership, and `staff.department` membership on the server.
2. **Real-Time Room Isolation:** Socket.IO verifies the handshake JWT against `JWT_SECRET` and `TokenBlacklist` before joining server-derived rooms (`user_<id>`, `department_<id>`, `support_dept_<deptId>`, `services_directory`, `admin_room`). Private support request updates and transfers are never broadcast globally.
3. **Privacy-Preserving AI Proxy:** `Chatbot.jsx` sends `{ message, reset }` to `POST /api/chatbot/query`. `chatbotController.js` resolves identity strictly from the verified JWT (ignoring client-supplied IDs), applies per-session rate limiting (25 req/min), builds an owner-scoped context snapshot (excluding document binaries, `storageKey`s, and other students' records), and calls FastAPI `/chat` with a timeout—falling back to a grounded Node-side response if FastAPI or Ollama is unavailable.
4. **Private Document Storage:** Student document uploads (`POST /api/documents/requests/:requestId`) are validated in memory for MIME type (`application/pdf`, `image/jpeg`, `image/png`) and per-requirement size limits, saved under opaque UUID filenames inside `backend/private_storage/documents/` (outside static `/uploads`), and streamed only through `GET /api/documents/requests/:requestId/:documentId/file` after verifying ownership or department staff authorization.

For complete entity relationships and event tables, see **[ARCHITECTURE.md](./ARCHITECTURE.md)**.

---

## Project Structure

```text
campus-queue-management-system/
├── frontend/
│   ├── index.html                        # Pre-paint Light/Dark theme bootstrap & metadata
│   ├── vite.config.js                    # Vite config & /api local proxy
│   ├── public/
│   │   ├── _redirects                    # Netlify SPA routing rules
│   │   ├── sw.js                         # Web Push service worker
│   │   └── assets/                       # Official KIET logo & campus imagery
│   └── src/
│       ├── App.jsx                       # Lazy routes, ProtectedRoute, MotionConfig, Toaster
│       ├── index.css                     # Design tokens, Light/Dark themes, selective glassmorphism
│       ├── lib/                          # Centralized motion presets, theme sync, status constants
│       ├── services/                     # Axios API clients & Socket.IO singleton
│       ├── components/
│       │   ├── ui/                       # Button, Card, GlassCard, StatCard, Modal, CommandPalette, etc.
│       │   ├── services/                 # CampusServiceDirectory, ServiceDetailDrawer, ServiceManager
│       │   ├── support/                  # RequestDetailDrawer, RequestDocumentsPanel
│       │   ├── intelligence/             # ServiceIntelligenceDashboard (Admin & Staff modes)
│       │   ├── student/                  # StudentHelpdesk, FeedbackPrompt, FeedbackModal, QueueRunner
│       │   ├── admin/                    # AdminAnalytics, DemoControlsCard
│       │   └── Chatbot.jsx               # Context-aware AI assistant widget + ErrorBoundary
│       └── pages/                        # Home, About, Login, Signup, Profile, NotFound,
│                                         #   student/, staff/, admin/, guest/
│
├── backend/
│   ├── server.js                         # Express 5 + CORS + Socket.IO server & room guards
│   ├── config/db.js                      # MongoDB connection
│   ├── middleware/                       # authMiddleware.js, uploadDocument.js, uploadEmergency.js
│   ├── models/                           # 15 Mongoose models (User, Department, Queue, Ticket,
│   │                                     #   SupportRequest, Counter, Appointment, AuditLog, etc.)
│   ├── controllers/                      # 15 route controllers
│   ├── routes/                           # 15 Express routers mounted under /api/*
│   ├── services/                         # routing, intelligence, documentStorage, crowdStatus, email, demoSeed
│   ├── utils/                            # supportUtils, serviceUtils, availabilityUtils, queueUtils, demoMode
│   ├── scripts/seedDemoData.js           # Idempotent demo seed / reset / reseed CLI
│   └── tests/supportRequest.test.js      # Automated Node unit test suite
│
├── Chatbot/
│   ├── main.py                           # FastAPI assistant (/chat, /analyze-sentiment) & Ollama RAG
│   ├── Knowledge.txt                     # Grounded CampusFlow workflow & FAQ knowledge base
│   ├── requirements.txt                  # Python dependencies
│   └── analytics/                        # Auxiliary MongoDB queue analytics modules
│
├── docs/
│   ├── screenshots/                      # Verified application screenshots
│   └── README_ASSETS.md                  # Screenshot & asset inventory notes
│
├── ARCHITECTURE.md                       # Detailed system & real-time event architecture
├── API_REFERENCE.md                      # Complete REST & Socket.IO API contract reference
├── FRONTEND_DESIGN_SYSTEM.md             # Brand palette, tokens, glassmorphism & motion guide
├── FRONTEND_QA_REPORT.md                 # Build, lint, regression & UI QA report
├── PROJECT_CONTEXT.md                    # Audit baseline & technical context
└── CHANGELOG.md                          # Phase-by-phase engineering changelog
```

---

## Installation and Local Setup

### Prerequisites
- **Node.js** `v20+` (verified on `v24.20.0`) and **npm**
- **Python** `3.10+` (verified on `3.14`) and **pip** *(optional if running without the FastAPI AI service; Node provides an automatic grounded fallback)*
- **MongoDB** (local instance or **MongoDB Atlas** cluster)
- **Ollama** *(optional, for local LLM generation)* with `ollama pull tinyllama`

### 1. Clone the Repository
```bash
git clone https://github.com/SonuKumarAnalyst/KIET-Smart-Queue-Management-.git
cd KIET-Smart-Queue-Management-
```

### 2. Install Dependencies
```bash
# Backend dependencies
cd backend
npm install

# Frontend dependencies
cd ../frontend
npm install

# Python AI Assistant dependencies (optional)
cd ../Chatbot
pip install -r requirements.txt
```

### 3. Configure Environment Variables

Create `backend/.env` (never commit real secrets):

```env
# Required
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/campusflow
JWT_SECRET=replace_with_a_long_random_secret
FRONTEND_BASE_URL=http://localhost:5173

# Optional Server & Timezone
PORT=5000
CAMPUS_TIMEZONE=Asia/Kolkata

# Optional AI Assistant Connection
CHATBOT_URL=http://127.0.0.1:8005
CHATBOT_AUTOSTART=false
CHATBOT_TIMEOUT_MS=12000

# Optional Isolated Sandbox Dataset Mode (false by default in production)
DEMO_MODE=false

# Optional Integrations (Web Push, SMTP Email, Video Calls)
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
EMAIL_USER=your_smtp_email
EMAIL_PASS=your_smtp_app_password
JITSI_DOMAIN=meet.jit.si
```

Create `frontend/.env`:

```env
# Required
VITE_API_URL=http://localhost:5000/api

# Optional (for browser Web Push subscriptions)
VITE_VAPID_PUBLIC_KEY=your_vapid_public_key
```

*(Optional)* Environment variables supported by `Chatbot/main.py`:
```env
PORT=8005
OLLAMA_URL=http://localhost:11434/api/chat
OLLAMA_MODEL=tinyllama:latest
OLLAMA_TIMEOUT=10
```

### 4. Start the Services

Open three terminals (or two if using Node's built-in grounded assistant fallback):

```bash
# Terminal 1 — Backend API & Socket.IO (:5000)
cd backend
npm run dev        # or `npm start`
```

```bash
# Terminal 2 — React + Vite Frontend (:5173)
cd frontend
npm run dev
```

```bash
# Terminal 3 — FastAPI AI Assistant (:8005, optional)
cd Chatbot
python main.py
```

Open **`http://localhost:5173`** in your browser (`http://localhost:5000/` should return `KIET CampusFlow backend is running`).

<details>
<summary><strong>Optional: Populating Isolated Sandbox Data &amp; Running Checks</strong></summary>

<br />

To explore the platform locally with pre-populated sample departments, services, historical requests, and queue activity:
1. Set `DEMO_MODE=true` (and optionally `DEMO_DEFAULT_PASSWORD=<your_local_password>`) in `backend/.env`.
2. Run the idempotent seeder from `backend/`:
   ```bash
   npm run demo:seed      # Upsert isolated sample records (isDemo: true)
   npm run demo:reseed    # Reset demo-only records and seed fresh
   npm run demo:reset     # Remove only isDemo: true records & synthetic PDFs
   ```

**Verification Commands:**
```bash
# Backend unit tests
node --test backend/tests/supportRequest.test.js

# Frontend lint & production build
cd frontend
npm run lint
npm run build
```

</details>

---

## API Overview

The Express backend mounts **15 modular route groups** under `/api`:

| Route Prefix | Access Scope | Responsibilities |
| --- | --- | --- |
| `/api/auth` | Public / JWT | Registration, login, profile updates, and `TokenBlacklist` logout |
| `/api/services` | Public / Staff / Admin | Campus Service Directory discovery, CRUD, live availability, schedules, and history |
| `/api/support` | Student / Staff / Admin | `CF-YYYY-NNNNNN` request creation, tracking, responses, smart routing (`/routing/recommend`), and cross-department transfers |
| `/api/documents` | Student (owner) / Staff (dept) / Admin | Private document upload, deletion, authenticated binary streaming, and verification |
| `/api/student` | Student | Active departments, queue join/cancel, live ticket status, `Step Away` hold, `No-Show` restore, feedback, and emergency requests |
| `/api/staff` | Staff (assigned dept) | Counter `call-next`, `complete`, `no-show`, pause/limit controls, notes, ticket transfers, broadcasts, daily QR, and emergencies |
| `/api/guest` | Public (`x-guest-token`) | QR session entry, walk-in ticket creation, live ticket restoration, and cancellation |
| `/api/queue` | Public | Currently serving counter tokens and real-time `GREEN / YELLOW / RED` crowd levels |
| `/api/appointments` | Student / Staff | 30-minute department slot availability, booking, cancellation, and priority check-in |
| `/api/admin` | Admin | Department CRUD, staff assignment, legacy analytics, load balancing, feedback, and audit logs |
| `/api/admin/intelligence` | Admin | Institution-wide Service Intelligence KPIs, demand trends, bottlenecks, queues, workload, 7-day forecasts, recommendations, and CSV export |
| `/api/staff/intelligence` | Staff (assigned dept) | Server-enforced department-scoped Service Intelligence and CSV export |
| `/api/chatbot` | Optional JWT / Guest | Rate-limited, owner-scoped AI assistant proxy with automatic offline fallback |
| `/api/calls` | Authenticated Participant | Staff-to-student Jitsi Meet video consultation signaling |
| `/api/notifications` & `/api/demo` | JWT / Admin (`DEMO_MODE`) | Web Push subscriptions and restricted sandbox dataset management |

Full request/response schemas and Socket.IO event contracts are documented in **[API_REFERENCE.md](./API_REFERENCE.md)**.

---

## Security and Privacy

- **Authentication & Session Controls:** Passwords hashed with `bcryptjs`; signed JWTs verified on every protected REST endpoint and Socket.IO handshake against `JWT_SECRET` and `TokenBlacklist`.
- **Strict Role & Department Isolation:** Every staff operation verifies `User.department` on the server rather than trusting client parameters; students can read or upload files only on requests they own (`request.student === req.user.id`).
- **Private Document Protection:** Uploaded student documents are validated for MIME type and file size in memory, stored outside public static folders with randomized UUID keys, never logged or sent to the LLM, and streamed with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
  - *Storage Note:* The current storage service (`backend/services/documentStorage.service.js`) writes to local server disk (`backend/private_storage/documents/`). On ephemeral container hosts (such as Render free tier), local disk resets across container redeploys; production deployments requiring permanent retention should back this abstraction with S3-compatible or GCS object storage.
- **AI Prompt-Injection & Privacy Defenses:** The LLM never queries MongoDB directly for user records. Retrieved FAQ text is isolated inside `<untrusted_context>` delimiters, JWTs/secrets are never placed in prompts, and CSV exports escape spreadsheet formula prefixes (`=`, `+`, `-`, `@`) while stripping all student PII.
- **Sandbox Dataset Isolation:** Internal demo tooling is disabled by default (`DEMO_MODE=false`), uses real `bcryptjs` + JWT authentication (no public auth bypass), and enforces server-side `{ isDemo: true }` vs. `{ isDemo: { $ne: true } }` query filters so sandbox and production records never mix.

---

## Deployment

KIET CampusFlow is structured for multi-service cloud deployment:

| Layer | Platform | Configuration Summary |
| --- | --- | --- |
| **Frontend SPA** | **Netlify** | Base directory `frontend`, build command `npm run build`, publish `dist`, `VITE_API_URL` pointing to Render backend `/api` ([Live App](https://kietsmartqueue.netlify.app/)) |
| **Backend API & Socket.IO** | **Render** (Node Web Service) | Root `backend`, start command `npm start`, configured with `MONGO_URI`, `JWT_SECRET`, `FRONTEND_BASE_URL`, and optional `CHATBOT_URL` |
| **AI Assistant Service** | **Render** (Python Web Service) | Root `Chatbot`, runs FastAPI via `uvicorn`, connected internally via backend `CHATBOT_URL` |
| **Database** | **MongoDB Atlas** | Cloud replica set storing operational collections and serving `$facet` analytics pipelines |

---

## Project Team

Developed at **KIET Deemed to be University, Ghaziabad, Uttar Pradesh, India**  
**Programme:** Master of Computer Applications (**MCA-B, Batch 2026–2028**)

| Team Member | Role & Contributions | Profile |
| --- | --- | --- |
| **Sonu Kumar** | Full-Stack Architecture, Backend & Service Intelligence, UI/UX Engineering | [@SonuKumarAnalyst](https://github.com/SonuKumarAnalyst) |
| **Bhavik Sharma** | Core Platform Development, Queue & Service Workflows | KIET MCA-B (2026–2028) |
| **Dhruv Dalal** | Core Platform Development, Frontend & Integration Testing | KIET MCA-B (2026–2028) |

**Project Supervisor:** **Ms. Mahima Tayal**, Assistant Professor, KIET Deemed to be University.

---

## Project Documentation

| Document | Description |
| --- | --- |
| **[ARCHITECTURE.md](./ARCHITECTURE.md)** | High-level topology, entity-relationship diagram, Socket.IO room/event matrix, and AI assistant pipeline |
| **[API_REFERENCE.md](./API_REFERENCE.md)** | Complete endpoint specifications, auth rules, query filters, and response payloads |
| **[FRONTEND_DESIGN_SYSTEM.md](./FRONTEND_DESIGN_SYSTEM.md)** | KIET Navy/Orange brand tokens, Light & Dark theme system, selective glassmorphism, and motion presets |
| **[FRONTEND_QA_REPORT.md](./FRONTEND_QA_REPORT.md)** | Build, ESLint, unit test, theme, and functional regression verification report |
| **[PROJECT_CONTEXT.md](./PROJECT_CONTEXT.md)** | Engineering audit baseline, environment variable map, and known technical limitations |
| **[CHANGELOG.md](./CHANGELOG.md)** | Chronological record of platform phases, bug fixes, and architectural upgrades |
| **[docs/README_ASSETS.md](./docs/README_ASSETS.md)** | Inventory and viewport specifications for repository screenshot assets |

---

## Future Enhancements

The following capabilities are planned for future iterations and are distinct from the currently implemented platform:

- **Persistent Cloud Object Storage:** Backing `documentStorage.service.js` with Amazon S3 or Google Cloud Storage so uploaded verification files persist across ephemeral container restarts.
- **Conversational Queue Analytics Wiring:** Connecting the auxiliary `Chatbot/analytics/` aggregation handlers directly into `/chat` for natural-language historical wait-time queries.
- **Expanded Push & Appointment Check-In UX:** Surfacing one-click priority-1 appointment check-in buttons in the student appointment view and guest-compatible Web Push opt-in prompts.
- **Distributed Session & Rate-Limit Store:** Moving in-memory chatbot session context and rate-limit buckets to Redis for multi-instance horizontal scaling.
- **Automated End-to-End Browser Regression Suite:** Adding CI-executed Playwright test coverage across Student, Staff, Guest, and Admin role journeys.
