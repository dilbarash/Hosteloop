# HostelLoop — Hostel Maintenance & Accountability Portal

HostelLoop replaces chaotic WhatsApp complaint threads, one-way Google Forms, and fragmented email chains with a transparent, role-scoped maintenance workflow: **Submitted → Acknowledged → Assigned → In Progress → Awaiting Verification → Student-Verified Closed** (with Reopen, Reject, Duplicate Support, Audit Trail, and Privacy-Safe Public Sharing).

- **Live Deployment:** https://hosteloop.vercel.app/login *(placeholder — replace/confirm final Vercel URL before submission)*
- **Demo Video (2–5 min):** `[TODO: Add final demo video link]`
- **Project Documentation:** [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- **Verification & Test Checklist:** [docs/TEST_CHECKLIST.md](docs/TEST_CHECKLIST.md)

---

## Portal Screenshots

| Login & Demo Picker | Hosteller Portal | Warden Console | Maintainer Workspace | Public Share Tracker |
| :---: | :---: | :---: | :---: | :---: |
| `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` |

---

## Implemented Features

### 1. Authentication, RBAC & Backend Integrity
- **Authoritative Sessions:** HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` demo cookie verified on every request against PostgreSQL `users` (`HOSTELLER`, `WARDEN`, `MAINTAINER`). Client-supplied roles are never trusted.
- **Strict Role Transitions (`PATCH /api/complaints/[id]`):**
  - Maintainers can only update assigned tickets to `IN_PROGRESS` or `AWAITING_VERIFICATION` (with required remarks) and are blocked from closing or rejecting (`403 Forbidden`).
  - Only the reporting Hosteller can transition `AWAITING_VERIFICATION` → `CLOSED` or `REOPENED` (with reason, min 5 chars).
  - Wardens can acknowledge, update priority, assign/reassign (creating `assignments` rows + `due_at`), escalate, reject spam (`REJECTED` with reason), or perform audited `FORCE_CLOSE` overrides (`AWAITING_VERIFICATION` only, mandatory reason).
- **Optimistic Concurrency:** Atomic `WHERE id = $1 AND version = $2` updates returning `409 Conflict` with an in-UI reload prompt on stale tabs. Ownership/role `403` checks execute *before* the version check to prevent version probing.
- **Duplicate Prevention & Spam Guard:** Live `?checkDuplicate=true&category=&block=&floor=` lookup returns open non-sensitive complaints; `POST /api/complaints/[id]/support` records idempotent "+1 I have this issue too" counts. Hostellers are capped at 5 active open complaints (`429 Too Many Requests`).
- **Reporter Anonymisation:** All `MAINTAINER` responses return `"Student (Anonymised)"`, null out `reporter_id`/`reporter_email`, and hide hosteller identities inside `activity` and `task_updates`.
- **Hardened Photo Uploads (`POST /api/upload`):** JPEG/PNG/WebP only, 3 MB limit, plus binary magic-byte signature validation into Supabase Storage (`complaint-photos`). Complaint `photo_url` values are restricted to `http://` or `https://`.
- **Single-Query Analytics (`GET /api/analytics`):** DB-computed totals, status/category/priority/block breakdowns, average acknowledgement & resolution hours, overdue count, and maintainer workload.

### 2. Complete Role Portals & Public Tracker
- **Login & Redirects (`/`, `/login`):** Five one-click demo logins; `/` redirects cleanly to `/login` or the signed-in portal.
- **Hosteller Portal (`/hosteller`):** Active complaint quota (`X/5`), complaint submission modal with live duplicate detection & "+1 affected" merge, optional photo upload, private/sensitive toggle, **My Complaints**, **Open Floor Issues** feed, **Announcements**, activity comments, **Verify & Close** / **Reopen with reason**, `409 Conflict` reload banner, and one-click **Copy WhatsApp Share Link**.
- **Warden Console (`/warden`):** Multi-page portal covering **Dashboard** (`/warden`), **Complaints Queue** (`/warden/complaints` with search, filters, status tabs incl. `REJECTED`, desktop table & mobile cards), **Complaint Detail & Actions** (`/warden/complaints/[id]` with local-timezone due dates, acknowledge, update priority, assign/reassign, escalate, reject, `FORCE_CLOSE` override, maintainer photo updates, comments, share link, and `409` reload banner), **Assignments** (`/warden/assignments`), **Analytics** (`/warden/analytics` with horizontally scrollable 14-day trend & workload cards), and **Announcements** (`/warden/announcements`).
- **Maintainer Workspace (`/maintainer`):** KPI summary, filterable assigned ticket list (showing `"Student (Anonymised)"`), task detail modal with issue photo, **Mark In Progress**, **Mark Awaiting Verification** (mandatory remarks + optional completion proof photo), blocked-close reminder, repair updates history, comments, `409 Conflict` reload banner, and staff **Announcements**.
- **Public WhatsApp Share Tracker (`/track/[ticketCode]` & `GET /api/track/[ticketCode]`):** Mobile-first read-only tracker exposing **only** `ticket_code`, `title`, `category`, `block`, `floor`, `priority`, `status`, `affected_count`, timestamps, and scrubbed status milestones. No reporter identity, room number, description, staff name, or internal comments are returned. Sensitive tickets (`is_sensitive = true`) return `404`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Turbopack, Cache Components)
- **UI:** React 19, Tailwind CSS v4, `lucide-react`, `Inter` (`next/font/google`)
- **Validation:** Zod v4
- **Database & Storage:** Supabase (PostgreSQL + Storage) via `@supabase/supabase-js`

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize Supabase:**
   - Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
   - Creates all 7 tables, `CHECK` constraints, indexes, the `updated_at` trigger, the `increment_complaint_affected_count` RPC, enables RLS, creates the `complaint-photos` storage bucket, and seeds the fictional demo accounts/records.
3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Fill in all keys from [`.env.example`](.env.example):
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
   - `SUPABASE_SERVICE_ROLE_KEY` — Server-only service role key (never exposed to browser)
   - `SESSION_SECRET` — Strong random string used to sign the `HttpOnly` demo session cookie
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (redirects to `/login`).
5. **Verify lint & production build:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Demo Login Credentials

All accounts below are **fictional demo accounts** seeded by `supabase/schema.sql`. Click any profile card on `/login` (no password required in demo mode).

| Role | Full Name | Email | Block / Dept |
| :--- | :--- | :--- | :--- |
| `HOSTELLER` | Aarav Sharma | `student@hostelloop.demo` | Block A • Floor 3 • Room A-304 |
| `HOSTELLER` | Riya Nair | `student2@hostelloop.demo` | Block A • Floor 3 • Room A-308 |
| `WARDEN` | Dr. Suresh Rao | `warden@hostelloop.demo` | Admin Block • Room W-101 |
| `MAINTAINER` | Ramesh Kumar | `plumber@hostelloop.demo` | Plumbing Department |
| `MAINTAINER` | Kiran Verma | `electrician@hostelloop.demo` | Electrical Department |

---

## Known Limitations, Privacy & Non-Emergency Scope

- **Non-Emergency Scope:** HostelLoop is strictly for **non-emergency hostel maintenance** and does **not** replace official campus fire, medical, ragging, or security emergency channels. Every page/shell includes a clear disclaimer, and sensitive tickets (`is_sensitive = true`) are excluded from public feeds, duplicate checks, and `/track/[ticketCode]`.
- **Demo Auth Only:** Login selects among seeded fictional accounts via email without passwords. Production deployment requires campus SSO / Supabase Auth + MFA.
- **Partial Adoption:** Unregistered peers can view live progress via `/track/[ticketCode]`, but submitting tickets, adding "+1 affected", and verifying closures require signing in.
- **Admin Override Trust:** Wardens can `FORCE_CLOSE` only `AWAITING_VERIFICATION` tickets with a mandatory audit-logged reason (prevents permanently stuck tickets when a student leaves campus).
- **Round 2 / 10× Scaling Notes:** Move `/api/analytics` aggregation to SQL views/materialized views; add cursor pagination to `GET /api/complaints`; replace 4-digit random `HST-XXXX` codes (9,000 cap) with a PostgreSQL sequence or base32 codes; add edge rate limiting (Upstash/Redis) and `pg_trgm` search indexing; wire push/WhatsApp/Supabase Realtime notifications.

---

## Open-Source Credits

Exact packages from [`package.json`](package.json):

### Runtime Dependencies
- [`@supabase/supabase-js`](https://github.com/supabase/supabase-js) (`^2.121.0`) — MIT License
- [`lucide-react`](https://github.com/lucide-icons/lucide) (`^1.96.0`) — ISC License
- [`next`](https://github.com/vercel/next.js) (`16.5.3`) — MIT License
- [`react`](https://github.com/facebook/react) (`19.3.1`) — MIT License
- [`react-dom`](https://github.com/facebook/react) (`19.3.1`) — MIT License
- [`zod`](https://github.com/colinhacks/zod) (`^4.6.7`) — MIT License

### Development Dependencies
- [`@tailwindcss/turbopack`](https://github.com/tailwindlabs/tailwindcss) (`4.3.3`) — MIT License
- [`tailwindcss`](https://github.com/tailwindlabs/tailwindcss) (`4.3.3`) — MIT License
- [`typescript`](https://github.com/microsoft/TypeScript) (`^5`) — Apache-2.0 License
- [`eslint`](https://github.com/eslint/eslint) (`^10`) — MIT License
- [`eslint-config-next`](https://github.com/vercel/next.js) (`16.5.3`) — MIT License
- `@types/node` (`^20`), `@types/react` (`^19`), `@types/react-dom` (`^19`) — MIT License

### Typography
- [Inter](https://fonts.google.com/specimen/Inter) loaded via `next/font/google` — SIL Open Font License 1.1

---

## AI Tool Disclosure

This project was built with assistance from:
- **Google Antigravity** — architecture scaffolding, SQL schema & seed data, REST APIs & security hardening, public share tracker, Hosteller & Maintainer portal integration, Warden Console fixes, documentation, and build/lint verification.
- **GitHub Copilot** — inline code completion and iterative editing assistance.

All generated code, RBAC rules, privacy checks, and documentation were reviewed by the team.

---

## Team Roles

- **Member 1 (`[Name / GitHub]`):** Database schema & seed data, auth/RBAC helpers, REST APIs & security hardening, shared UI components, public `/track/[ticketCode]` tracker, final integration, testing, and documentation.
- **Member 2 (`[Name / GitHub]`):** Hosteller Portal (`src/app/hosteller/`, `src/components/hosteller/`).
- **Member 3 (`[Name / GitHub]`):** Warden Console (`src/app/warden/`, `src/components/warden/`).
- **Member 4 (`[Name / GitHub]`):** Maintainer Workspace (`src/app/maintainer/`, `src/components/maintainer/`).
