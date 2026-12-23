# KIET Smart Queue — API Reference

**Base URL:** `${VITE_API_URL}` (default local: `http://localhost:5000/api`)  
**Authentication Header:** `Authorization: Bearer <JWT>` (for protected endpoints)  
**Guest Header:** `x-guest-token: <UUID>` (for guest endpoints)

---

## 1. Health & Static Assets

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Health check (`"KIET Smart Queue backend is running 🚀"`) |
| `GET` | `/uploads/emergency_proofs/:filename` | Public | Serves uploaded emergency proof files (JPEG/PNG/PDF) |

---

## 2. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/auth/signup` | Public | `{ fullName, email, password, role? }` | `201`: `{ message, userId }` |
| `POST` | `/api/auth/login` | Public | `{ email, password }` | `200`: `{ message, token, user: { id, fullName, role } }` |
| `POST` | `/api/auth/logout` | JWT (`protect`) | — | `200`: `{ message }` (blacklists token until expiry) |
| `GET` | `/api/auth/me` | JWT (`protect`) | — | `200`: `{ id, role }` |
| `GET` | `/api/auth/profile` | JWT (`protect`) | — | `200`: User document (excluding `password`, with populated `department.name`) |
| `PUT` | `/api/auth/profile` | JWT (`protect`) | `{ fullName?, email?, password? }` | `200`: `{ message, user: { fullName, email } }` |

---

## 3. Admin (`/api/admin`)

All routes require `protect` + `req.user.role === "admin"`.

| Method | Endpoint | Request Body / Params | Response |
| --- | --- | --- | --- |
| `GET` | `/api/admin/departments` | — | `200`: Array of `Department` (with populated `staff: fullName, email`) |
| `POST` | `/api/admin/departments` | `{ name, description?, services?, location? }` | `201`: `{ message, department }` (also auto-creates `Queue` & `AuditLog`) |
| `PUT` | `/api/admin/departments/:id` | `{ name?, description?, isActive?, services?, location? }` | `200`: `{ message, department }` (logs `UPDATE_DEPARTMENT`) |
| `DELETE` | `/api/admin/departments/:id` | Param `:id` | `200`: `{ message }` (deletes `Queue`, unassigns staff, logs `DELETE_DEPARTMENT`) |
| `GET` | `/api/admin/staff` | — | `200`: Array of staff `User` (`_id, fullName, email, department`) |
| `POST` | `/api/admin/assign-staff` | `{ staffId, departmentId }` | `200`: `{ message, staffId, departmentId }` (moves staff from old dept, logs `ASSIGN_STAFF`) |
| `GET` | `/api/admin/analytics` | — | `200`: `{ peakHours, resolutionTimes, deptVolume, overallStats, staffPerformance, feedbackRatings, avgMetrics }` |
| `GET` | `/api/admin/feedback` | — | `200`: Array of `{ _id, ticketNumber, department, options, comment, sentiment, submittedAt }` |
| `GET` | `/api/admin/audit-logs` | — | `200`: Latest 100 `AuditLog` entries with `performedBy` (`fullName, email`) |
| `GET` | `/api/admin/predictive-staffing` | — | `200`: `{ alerts: [{ day, hour, predictedVolume, severity, recommendation }] }` (top 5 spikes > 1.5x avg) |
| `GET` | `/api/admin/staff-load-balancing` | — | `200`: `{ departmentLoad: [...], suggestions: [{ from, fromId, to, toId, reason, action }] }` |

---

## 4. Student (`/api/student`)

All routes require `protect` (most also verify `req.user.role === "student"`).

| Method | Endpoint | Request Body / Query | Response |
| --- | --- | --- | --- |
| `GET` | `/api/student/departments` | — | `200`: Active departments (`_id, name, description, services`) |
| `POST` | `/api/student/join-queue` | `{ departmentId, serviceName? }` | `201`: `{ message, ticketNumber, position, estimatedWaitTime, ticketId }` |
| `GET` | `/api/student/my-ticket` | — | `200`: Active ticket `{ _id, ticketNumber, status, departmentId, departmentName, position, waitingPosition, estimatedWaitTime }` or `null` |
| `POST` | `/api/student/cancel` | `{ departmentId }` | `200`: `{ message }` (marks active ticket `no-show`) |
| `GET` | `/api/student/ticket-history` | — | `200`: Array of `{ _id, ticketNumber, department, status, joinedAt, servedAt, feedbackSubmitted }` |
| `POST` | `/api/student/feedback` | `{ ticketId, options[], comment? }` | `201`: `{ message, feedbackId }` (runs AI sentiment if comment > 5 chars) |
| `POST` | `/api/student/toggle-hold` | — | `200`: `{ message, status: "hold" \| "waiting" }` |
| `GET` | `/api/student/traffic/:departmentId` | Param `:departmentId` | `200`: Hourly ticket count aggregation `[{ _id: hour, count }]` |
| `POST` | `/api/student/restore-ticket` | `{ ticketId }` | `200`: `{ message, status: "waiting" }` (valid within 5 min of `noShowAt`) |
| `GET` | `/api/student/emergency-status` | Query `?departmentId=...` | `200`: `{ active: boolean }` |
| `GET` | `/api/student/emergency-history` | — | `200`: Student's `Emergency` records with `department.name` |
| `POST` | `/api/student/emergency-request` | `multipart/form-data`: `departmentId`, `reason`, `proof` (file, max 5 MB, JPEG/PNG/PDF) | `200`: `{ message: "Emergency request sent" }` |

---

## 5. Staff (`/api/staff`)

All routes require `protect` (most also check `req.user.role === "staff"`).

### Profile, QR & Stats
| Method | Endpoint | Request | Response |
| --- | --- | --- | --- |
| `GET` | `/api/staff/me` | — | `200`: Staff user + `department` + `currentTicketDetails` (auto-creates `Queue` if missing) |
| `GET` | `/api/staff/department/qr` | — | `200`: `{ qrId, joinUrl, qrCode (data URL), validTill }` (daily QR per department) |
| `GET` | `/api/staff/queue-stats` | — | `200`: Today's counts `{ total, served, waiting, serving, onHold }` |
| `GET` | `/api/staff/department-tickets` | — | `200`: Active tickets (`waiting|serving|hold`) enriched with `studentName`, `studentID`, `waitingPosition`, `holdAt`, `joinedAt` |

### Queue Operations
| Method | Endpoint | Request Body | Response |
| --- | --- | --- | --- |
| `POST` | `/api/staff/call-next` | — | `200`: `{ message, ticketNumber, ticketId }` (priority DESC, createdAt ASC; skips `hold`; sends Push + Email) |
| `POST` | `/api/staff/complete` | — | `200`: `{ message, ticketNumber }` (ends active call, resolves emergency if linked, emits feedback prompt, sends Email) |
| `POST` | `/api/staff/no-show` | `{ ticketId }` | `200`: `{ message }` (requires >= 5 min elapsed since `calledAt`) |
| `POST` | `/api/staff/toggle-queue` | — | `200`: `{ message, isOpen }` |
| `POST` | `/api/staff/toggle-pause` | `{ pauseMessage? }` | `200`: `{ message, isPaused, pauseMessage }` |
| `POST` | `/api/staff/set-limit` | `{ maxTickets }` | `200`: `{ message, maxTickets }` |
| `POST` | `/api/staff/increase-limit` | `{ increaseBy }` | `200`: `{ message, maxTickets }` (also reopens queue) |

### Notes, Transfers & Broadcasts
| Method | Endpoint | Request Body / Params | Response |
| --- | --- | --- | --- |
| `POST` | `/api/staff/add-note` | `{ ticketId, content }` | `200`: `{ message, ticket }` |
| `POST` | `/api/staff/transfer` | `{ ticketId, toDepartmentId, internalNote?, targetPosition? (1 \| 2 \| null) }` | `200`: `{ message, ticket }` |
| `POST` | `/api/staff/broadcast` | `{ message }` | `200`: `{ message: "Broadcast sent successfully" }` |
| `GET` | `/api/staff/ticket/:ticketId` | Param `:ticketId` | `200`: Populated `Ticket` (`user`, `notes.author`) |
| `GET` | `/api/staff/transfer-departments` | — | `200`: Active departments (`_id, name`) |

### Staff Emergencies & Support Requests
| Method | Endpoint | Request Body / Params | Response |
| --- | --- | --- | --- |
| `GET` | `/api/staff/emergencies` | — | `200`: Pending `Emergency` list for staff's department |
| `GET` | `/api/staff/emergency/count` | — | `200`: `{ count }` (pending emergencies) |
| `GET` | `/api/staff/emergency/history` | — | `200`: All emergencies for staff's department |
| `POST` | `/api/staff/emergency/approve/:emergencyId` | Param `:emergencyId` | `200`: `{ message }` (upgrades/creates `priority: 2` ticket `E001`) |
| `POST` | `/api/staff/emergency/reject/:emergencyId` | Param `:emergencyId` | `200`: `{ message }` |
| `POST` | `/api/staff/emergency/start` | `{ emergencyId?, note? }` | `200`: `{ message, emergencyId }` |
| `POST` | `/api/staff/emergency/end` | — | `200`: `{ message: "Emergency resolved" }` |
| `GET` | `/api/staff/support-requests` | — | `200`: Department's `SupportRequest` list |
| `PUT` | `/api/staff/support-requests/:id` | `{ status, staffResponse? }` | `200`: `{ message, request }` |

---

## 6. Guest (`/api/guest`)

All routes are public; ticket continuity uses `x-guest-token` header.

| Method | Endpoint | Headers / Body / Params | Response |
| --- | --- | --- | --- |
| `GET` | `/api/guest/entry/:qrId` | Param `:qrId` | `200`: `{ redirectUrl }` (creates 5-min one-time `QrSession`) |
| `POST` | `/api/guest/join/:sessionToken` | Param `:sessionToken`, Header `x-guest-token?`, Body `{ name?, phone?, serviceName? }` | `201`: `{ message, ticketNumber, position, estimatedWaitTime, ticketId, guestToken }` |
| `POST` | `/api/guest/join` | Header `x-guest-token?`, Body `{ departmentId, serviceName?, name?, phone? }` | `201`: Same as above |
| `GET` | `/api/guest/restore` | Header `x-guest-token` | `200`: `{ ticketId, ticketNumber, status, department, departmentId, position, isGuest: true }` |
| `POST` | `/api/guest/cancel` | Header `x-guest-token` | `200`: `{ message, ticketNumber }` (marks ticket `completed`) |

---

## 7. Queue Public Status (`/api/queue`)

| Method | Endpoint | Auth | Params / Query | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/queue/current-serving/:departmentId` | Public | Param `:departmentId` | `200`: `{ servingTickets: [{ ticketNumber, servedBy }], latestTicket }` |
| `GET` | `/api/queue/crowd-status` | Public | Query `?departmentId=...` | `200`: `{ departmentId, queueLength, servingTickets, estimatedWaitTime, crowdLevel ("GREEN"\|"YELLOW"\|"RED"), dynamicAvgTime }` |

---

## 8. Appointments (`/api/appointments`)

All routes require `protect`.

| Method | Endpoint | Request Body / Query | Response |
| --- | --- | --- | --- |
| `POST` | `/api/appointments/book` | `{ departmentId, appointmentDate, timeSlot, purpose }` | `201`: `{ message, appointment }` (slots `10:00`–`15:30`, max 3/slot) |
| `GET` | `/api/appointments/my` | — | `200`: Array of student's appointments (filters out past `booked` slots for today) |
| `PUT` | `/api/appointments/cancel/:id` | Param `:id` | `200`: `{ message: "Appointment cancelled" }` |
| `POST` | `/api/appointments/check-in/:id` | Param `:id` | `200`: `{ message, ticket }` (creates `priority: 1` `APP001` ticket on appointment day) |
| `GET` | `/api/appointments/available` | Query `?departmentId=...&date=YYYY-MM-DD` | `200`: Array of `{ time, available, remaining, isPast }` |
| `GET` | `/api/appointments/department` | Query `?date=YYYY-MM-DD&departmentId?` | `200`: Department appointments with `user` (`fullName, email, studentID`) |

---

## 9. Support Helpdesk & Service Request Tracking (`/api/support`)

All routes require `protect`. Every new request is assigned an atomic, unique reference ID (`CF-YYYY-NNNNNN`) and records full `responses[]` and `activityHistory[]` while preserving `staffResponse` for backward compatibility.

| Method | Endpoint | Role | Params / Query / Body | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/support/requests` | `student` | Body `{ departmentId, category?, subject (3–120), description (10–2000) }` | `201`: `{ message, request }` (with `referenceId`, `responses[]`, `activityHistory[]`) |
| `GET` | `/api/support/requests/mine` | `student` | Query `?status&departmentId&search` | `200`: Student's own service requests sorted by `lastActivityAt DESC` |
| `GET` | `/api/support/requests/department` | `staff` | Query `?status&category&search` | `200`: Authorized department's requests (alias of `/api/staff/support-requests`) |
| `GET` | `/api/support/requests/admin` | `admin` | Query `?status&departmentId&category` | `200`: Campus-wide service requests (latest 200) |
| `GET` | `/api/support/requests/:id` | `student` (owner) / `staff` (dept) / `admin` | Param `:id` | `200`: Single request with populated `student`, `department`, `responses[]`, `activityHistory[]` |
| `PUT` | `/api/support/requests/:id` | `staff` (dept) | Body `{ status?, staffResponse? }` (validated transitions; `closed` is terminal) | `200`: `{ message, request }` (alias of `/api/staff/support-requests/:id`) |
| `POST` | `/api/support/routing/recommend` | Authenticated (`student`/`staff`/`admin`) | Body `{ subject?, description?, category? }` | `200`: `{ confidence ("high"\|"medium"\|"low"), lowConfidence, message, recommended, alternatives[] }` (grounded strictly in active MongoDB departments/services) |
| `GET` | `/api/support/routing/destinations` | `staff` / `admin` | — | `200`: Active departments with their active services and `liveAvailability` for transfer selection |
| `POST` | `/api/support/requests/:id/transfer` | `staff` (current dept) / `admin` | Body `{ destinationDepartmentId, destinationServiceId?, reason (5–500) }` (blocked on `closed` requests; alias `/api/staff/support-requests/:id/transfer`) | `200`: `{ message, request }` (preserves `referenceId`, `responses[]`, `submittedDocuments[]`; appends `transferHistory[]` & `"transferred"` activity event; notifies student, destination dept, source dept, and `admin_room`) |

---

## 10. Unified Campus Service Directory (`/api/services`)

Services are stored backward-compatibly inside `Department.services[]`. Public/student endpoints only return active services of active departments; management endpoints enforce `staff` (assigned department only) or `admin` permissions.

| Method | Endpoint | Auth / Role | Params / Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/services` | Public / Student | Query `?search&departmentId&category&availability&digitalOnly=true` | `200`: Array of active campus services with computed `liveAvailability` & `schedule` |
| `GET` | `/api/services/department/:departmentId` | Public / Student | Param `:departmentId` | `200`: Active services for the specified active department |
| `GET` | `/api/services/:serviceId` | Public / Auth | Param `:serviceId` | `200`: Single service detail with `liveAvailability` (inactive services hidden from public/students) |
| `GET` | `/api/services/:serviceId/availability` | Public / Student | Param `:serviceId` | `200`: `{ serviceId, serviceName, departmentId, departmentName, liveAvailability }` |
| `PATCH` | `/api/services/:serviceId/availability` | JWT (`staff` dept / `admin`) | Body `{ status (available\|busy\|limited-capacity\|temporarily-unavailable\|closed), operationalNote?, expectedReopenAt?, overrideExpiresAt?, maxCapacity? }` | `200`: `{ message, service }` (appends history & broadcasts `service_availability_updated`) |
| `POST` | `/api/services/:serviceId/availability/restore` | JWT (`staff` dept / `admin`) | Param `:serviceId` | `200`: `{ message, service }` (clears manual override, resumes schedule/normal availability) |
| `PUT` | `/api/services/:serviceId/schedule` | JWT (`staff` dept / `admin`) | Body `{ workingDays[], openTime, closeTime, breakStart?, breakEnd?, timezone? }` | `200`: `{ message, service }` |
| `GET` | `/api/services/:serviceId/availability/history` | JWT (`staff` dept / `admin`) | Param `:serviceId` | `200`: `{ serviceId, serviceName, departmentName, history[] }` |
| `GET` | `/api/services/manage` | JWT (`staff` / `admin`) | Query `?search&departmentId&category&status=active\|inactive\|incomplete` | `200`: Managed services (strictly staff's own department for `staff`, all departments for `admin`, with `isIncomplete` & `missingFields`) |
| `POST` | `/api/services` | JWT (`staff` / `admin`) | Body `{ departmentId (admin), name, shortDescription?, detailedDescription?, category?, requiredDocuments?, eligibility?, instructions?, estimatedDuration?, location?, operatingHours?, contactInfo?, isActive?, supportsDigitalRequest?, supportCategory?, supportsAppointment? }` | `201`: `{ message, service }` |
| `PUT` | `/api/services/:serviceId` | JWT (`staff` dept / `admin`) | Param `:serviceId`, partial service fields | `200`: `{ message, service }` |
| `PATCH` | `/api/services/:serviceId/status` | JWT (`staff` dept / `admin`) | Param `:serviceId`, Body `{ isActive? }` | `200`: `{ message, service }` |

---

## 11. Smart Document Readiness & Private Documents (`/api/documents`)

All document endpoints require `protect` (JWT). Uploaded files are stored in `backend/private_storage/documents/` outside public `/uploads`, never exposed via public URLs, and streamed only after verifying student ownership, staff department membership, or admin role.

| Method | Endpoint | Role | Request | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/documents/requests/:requestId` | `student` (owner) | `multipart/form-data`: `file` (PDF/JPG/JPEG/PNG, validated against service `acceptedFormats` & `maxSizeMB`), `requirementId?`, `documentName?` | `201`: `{ message, request }` (`storageKey` omitted) |
| `DELETE` | `/api/documents/requests/:requestId/:documentId` | `student` (owner) | Params `:requestId`, `:documentId` (blocked if `verified` or request `closed`) | `200`: `{ message, request }` |
| `GET` | `/api/documents/requests/:requestId/:documentId/file` | `student` (owner) / `staff` (dept) / `admin` | Params `:requestId`, `:documentId` | `200`: Private binary stream (`X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`) |
| `PATCH` | `/api/documents/requests/:requestId/:documentId/verify` | `staff` (dept) / `admin` | Body `{ status: "verified" \| "rejected", rejectionReason? (required when rejected) }` | `200`: `{ message, request }` (updates document status only; `SupportRequest.status` unchanged) |

---

## 12. Video Calls (`/api/calls`)

All routes require `protect`.

| Method | Endpoint | Role | Request Body / Params | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/calls/start` | `staff` | `{ ticketId }` | `201`: `{ callId, roomName, domain, ticketNumber, staffName, studentName, status }` |
| `POST` | `/api/calls/:callId/accept` | `student` | Param `:callId` | `200`: `{ callId, roomName, domain }` |
| `POST` | `/api/calls/:callId/reject` | participant | Param `:callId` | `200`: `{ message: "Call rejected" }` |
| `POST` | `/api/calls/:callId/end` | participant | Param `:callId` | `200`: `{ message: "Call ended" }` |
| `GET` | `/api/calls/active/:ticketId` | participant | Param `:ticketId` | `200`: `{ callId, roomName, domain, status }` or `null` |

---

## 13. Notifications & AI Campus Assistant

| Method | Endpoint | Auth | Request Body / Headers | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/notifications/subscribe` | JWT (`protect`) | Web Push `PushSubscription` JSON | `200`: `{ message: "Push subscription saved" }` |
| `POST` | `/api/chatbot/query` | Optional JWT (`Authorization: Bearer`) or `x-guest-token` (rate-limited: 25 req/min per session) | `{ message, reset?: boolean }` (client-supplied `userId`/`role` are ignored; identity is verified server-side) | `200`: `{ response, sources: [{ type, label }], actions: [{ label, route, tab? }], options: [{ label, value }], escalated: boolean }` (proxies to FastAPI `/chat` with strictly scoped live context; falls back to grounded Node-side response if FastAPI is unreachable) |

### Internal FastAPI Chatbot Service (`Chatbot/main.py`, default `:8005`)
| Method | Endpoint | Request Body | Response |
| --- | --- | --- | --- |
| `POST` | `/chat` | `{ question, userId, sessionKey, role, reset?, context }` (`context` assembled and owner-scoped by Node backend) | `{ answer, sources: [{ type, label }], actions: [{ label, route, tab? }], options: [{ label, value }], escalated: boolean }` |
| `POST` | `/analyze-sentiment` | `{ comment }` | `{ sentiment: "positive"\|"negative"\|"neutral", score: number }` |

---

## 14. Service Intelligence & Predictive Analytics (`/api/admin/intelligence` & `/api/staff/intelligence`)

All routes require `protect`. `/api/admin/intelligence/*` requires `role === "admin"`; `/api/staff/intelligence/*` requires `role === "staff"` and enforces server-side scoping to `staff.department` (students receive `403`).

**Common Query Parameters:** `?range=today|7d|30d|90d|custom&startDate=YYYY-MM-DD&endDate=YYYY-MM-DD&departmentId=<id|all>&serviceId=<id|all>&status=<status|all>&category=<category|all>` (max custom window: 365 days; default timezone: `CAMPUS_TIMEZONE || "Asia/Kolkata"`).

| Method | Endpoint (under `/api/admin/intelligence` or `/api/staff/intelligence`) | Response |
| --- | --- | --- |
| `GET` | `/summary` | Bundled `{ scope, overview, requests, performance, queues, workload, forecasts, recommendations }` executed in parallel |
| `GET` | `/overview` | Executive KPIs (`totalRequests`, status breakdown, `resolutionRate`, `avgResolutionHours`) + honest prior-period comparisons |
| `GET` | `/requests` | Daily/weekly/monthly volumes + department, service, category, and status distributions |
| `GET` | `/departments` | Department performance, pending ageing (`>72h`, `>7d`), bottleneck flags, and transfer pairs |
| `GET` | `/services` | Service demand, pending volume, avg resolution time, and availability disruption trends |
| `GET` | `/queues` | Separated `live` queue snapshot vs `historical` ticket metrics (avg measured wait, peak hours, daily trends, honest wait-accuracy availability notice) |
| `GET` | `/staff-workload` | Staff completed/active/response metrics + advisory imbalance indicator (no PII) |
| `GET` | `/forecasts` | Explainable 7-day moving-average + day-of-week forecast (requires >= 7 active days & >= 10 requests in 56-day lookback; otherwise returns `available: false`) |
| `GET` | `/recommendations` | Threshold-based advisory operational recommendations (`severity`, `basis`, `supportingMetric`, `suggestedAction`) |
| `GET` | `/export` | Formula-safe multi-section CSV download (`text/csv; charset=utf-8`, zero student PII, respects active filters) |

---

## 15. Demo Mode & Presentation Management (`/api/demo` & `/api/admin/demo`)

Demo Mode is disabled by default (`DEMO_MODE=true` required). All demo records carry `isDemo: true` and are strictly isolated server-side from production users (`isDemo: { $ne: true }`).

| Method | Endpoint | Auth / Role | Response |
| --- | --- | --- | --- |
| `GET` | `/api/demo/status` | Public | `200`: `{ demoModeEnabled: boolean }` (zero credentials or records exposed) |
| `GET` | `/api/admin/demo/status` | `protect` (`admin`) + `DEMO_MODE=true` | `200`: `{ demoModeEnabled: true, seeded, counts: { users, departments, services, queues, supportRequests, tickets, auditLogs } }` |
| `POST` | `/api/admin/demo/seed` | `protect` (`admin`) + `DEMO_MODE=true` | `200`: Runs idempotent demo seed and logs `DEMO_DATA_SEEDED` |
| `POST` | `/api/admin/demo/reset` | `protect` (`admin`) + `DEMO_MODE=true` | `200`: Deletes **only** `isDemo: true` records and `demo-*.pdf` files; logs `DEMO_DATA_RESET` |
| `POST` | `/api/admin/demo/reseed` | `protect` (`admin`) + `DEMO_MODE=true` | `200`: Performs demo-only reset + fresh seed; logs `DEMO_DATA_RESEEDED` |
