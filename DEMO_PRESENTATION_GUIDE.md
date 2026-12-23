# KIET CampusFlow — Demo & Presentation Guide

**Project:** KIET CampusFlow — Unified Campus Service Management Platform  
**Tagline:** *Discover. Prepare. Access. Track.*  
**Institution:** KIET Deemed to be University, Ghaziabad  
**Team:** Sonu Kumar, Bhavik Sharma, Dhruv Dalal (MCA-B, Batch 2026–2028)  
**Supervisor:** Ms. Mahima Tayal, Assistant Professor

---

## 1. Demo Environment Setup

Demo Mode is **disabled by default** for production safety. Enable it explicitly in `backend/.env` for local or staging demonstrations:

```env
DEMO_MODE=true
# Optional: override the local dev default demo password
# DEMO_DEFAULT_PASSWORD=YourStrongDemoPassword
# DEMO_STUDENT_PASSWORD=...
# DEMO_STAFF_PASSWORD=...
# DEMO_ADMIN_PASSWORD=...
```

> **Security Note:** Never enable `DEMO_MODE=true` on a live production database with real student records unless using an isolated demo database. Even when enabled on a shared database, all demo records carry `isDemo: true` and are strictly isolated server-side from production users (`isDemo: { $ne: true }`).

---

## 2. Seed, Reset, and Reseed Commands

Run from the `backend/` directory:

| Action | Command | Behaviour |
| --- | --- | --- |
| **Seed (Idempotent)** | `npm run demo:seed` | Upserts 6 demo departments, 19 services, 6 demo users, 70 support requests (5 showcase + 65 historical across 35 days), 6 queues, 46 tickets, and 3 synthetic sample PDFs. Safe to run multiple times. |
| **Reset (Demo-Only)** | `npm run demo:reset` | Removes **only** records where `isDemo: true` and synthetic `demo-*.pdf` files. Never deletes real users, departments, requests, or tickets. |
| **Reseed Fresh** | `npm run demo:reseed` | Performs a demo-only reset followed by a fresh seed — ideal right before your presentation. |

Administrators signed into a Demo Mode environment can also trigger **Seed**, **Reseed Fresh**, and confirmed **Reset Demo** directly from the **Admin Dashboard -> Departments & Queues -> Demo Environment Management** card.

---

## 3. Demo Account Provisioning

After running `npm run demo:seed`, the following isolated demo accounts are provisioned (passwords are read from `DEMO_*_PASSWORD` / `DEMO_DEFAULT_PASSWORD` in `backend/.env`, defaulting to `CampusFlow@Demo2026` in local dev — never hardcoded in frontend source):

| Role | Email | Assigned Scope |
| --- | --- | --- |
| **Demo Student** | `demo.student@campusflow.local` | Aarav Verma — 5 showcase requests + active queue ticket `D003` |
| **Demo Staff (Accounts)** | `demo.staff@campusflow.local` | Priya Nair — **Accounts and Finance** |
| **Demo Staff (Exam)** | `demo.staff.exam@campusflow.local` | Rajesh Mehta — **Examination Department** |
| **Demo Staff (Academic)** | `demo.staff.academic@campusflow.local` | Neha Gupta — **Academic Administration** |
| **Demo Administrator** | `demo.admin@campusflow.local` | Dr. Vikram Singh — Full Demo Environment oversight |

For hosted demonstrations, set strong custom values for `DEMO_STUDENT_PASSWORD`, `DEMO_STAFF_PASSWORD`, and `DEMO_ADMIN_PASSWORD` in your hosting platform's environment variables before running `npm run demo:seed`.

---

## 4. Recommended 8–10 Minute Presentation Flow

### Minute 0:00–1:30 — Platform Overview & Demo Mode Badge
- Open the application (`http://localhost:5173/`). Point out the official KIET CampusFlow branding (Navy `#02324D`, Orange `#F36621`) and the subtle bottom-left **DEMO ENVIRONMENT — SAMPLE DATA** indicator.
- Sign in as **Demo Student** (`demo.student@campusflow.local`).

### Minute 1:30–3:30 — Student Discovery, Availability & Document Readiness
1. Open **Campus Services** to show all 6 departments and 19 services with live availability badges (`Available`, `Busy`, `Limited Capacity`, `Temporarily Unavailable` on *Scholarship Fee Enquiry*, `Closed` on *Book Return Enquiry*, and `Availability not updated` on *Campus Assistance*).
2. Open **Bonafide Certificate** or **Marksheet Correction** to show the interactive **Document Readiness Checklist** (mandatory vs. optional documents, progress indicator, instructions).
3. Highlight the active live queue ticket (`D003` in *Accounts and Finance*) on the **Overview** tab showing real-time position and estimated wait.

### Minute 3:30–5:00 — Smart Department Routing & Request Tracking
1. Open **Requests & Help -> New Service Request**.
2. Type `"Need correction in my semester marksheet subject code"` — watch **Smart Department Routing** recommend **Examination Department · Marksheet Correction** with a **High Confidence Match** badge, live availability, explanation, and alternatives.
3. Try a vague description (`"general question xyz"`) to show honest **Manual Selection Needed** (low confidence — never forces selection).
4. Open the 5 seeded showcase requests (`CF-2026-900001`..`CF-2026-900005`):
   - `CF-2026-900001` (*Fee Receipt Request* — **In Progress**, verified sample PDF).
   - `CF-2026-900002` (*Bonafide Certificate* — **Visit Required**, one pending PDF + one rejected PDF with staff feedback).
   - `CF-2026-900003` (*Marksheet Correction* — **Open**, missing mandatory documents).
   - `CF-2026-900004` (*Document Verification* — **Resolved**, complete **Transfer History** from Examination Department → Academic Administration).
   - `CF-2026-900005` (*Library Assistance* — **Closed**).

### Minute 5:00–6:15 — AI Campus Assistant
Open the floating **Campus Assistant** (bottom-right) and ask:
- *"Which department handles marksheet correction?"* (Smart Routing + source badge + action buttons)
- *"What documents are required for a bonafide certificate?"* (Live service requirements)
- *"What is the status of my fee receipt request?"* (Owner-scoped `CF-2026-900001` status + latest staff reply)
- *"Which services are currently available?"* (Directory discovery)
- *"How do I contact the examination department?"* (Sample contact/location metadata)

### Minute 6:15–8:00 — Staff Operations, Document Verification & Transfer
1. Log out and sign in as **Demo Staff** (`demo.staff@campusflow.local` — Accounts and Finance).
2. Open **Support Requests**, inspect `CF-2026-900001`, preview/verify the synthetic sample PDF, add a response, or demonstrate **Reassign Department** (two-step Review & Confirm transfer with mandatory reason).
3. Open **Dept. Services -> Manage Availability** to toggle a service's live status (broadcasts in real time via Socket.IO).
4. Open **Dept. Intelligence** to show department-scoped analytics (isolated strictly to Accounts and Finance).

### Minute 8:00–10:00 — Admin Control Centre & Service Intelligence
1. Log out and sign in as **Demo Admin** (`demo.admin@campusflow.local`).
2. Show **Departments & Queues** (including the **Demo Environment Management** card).
3. Open **Service Intelligence**:
   - Show **Executive Overview** KPIs with period-over-period comparisons.
   - Toggle **Daily / Weekly / Monthly** request volume trends and **Department Performance & Bottleneck Signals**.
   - Show **Live Queue Snapshot** vs. **Historical Queue Peak Hours** (with honest wait-accuracy schema note).
   - Show **Predictive Demand Insights** (7-day moving-average + day-of-week forecast unlocked by 35 active days / 70 seeded requests).
   - Show **Staff Workload Distribution**, **Operational Recommendations**, and click **Export CSV** to download a clean, PII-free report.

---

## 5. Known Limitations & Troubleshooting

- **Local Disk Storage for Demo PDFs:** Synthetic demo PDFs are written to `backend/private_storage/documents/demo-*.pdf`. Ephemeral cloud filesystems (such as Render free tier) reset local disk on restart — re-run `npm run demo:seed` or click **Reseed Fresh** in the Admin panel after a container restart.
- **Demo Accounts Blocked (`403`):** Ensure `DEMO_MODE=true` is set in `backend/.env` and restart the Node backend.
- **AI Assistant Offline Fallback:** If the Python FastAPI service (`Chatbot/main.py`) or local Ollama is not running, the Node backend automatically serves grounded offline fallback responses using live MongoDB demo data.
- **Sample Data Disclaimer:** All demo operating hours, room locations, email addresses, and historical metrics are fictional sample data generated solely for demonstration and do not represent official KIET operational schedules or statistics.
