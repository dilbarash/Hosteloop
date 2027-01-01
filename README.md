# HosteLoop - Hostel Maintenance & Accountability Portal

HosteLoop replaces chaotic WhatsApp complaint threads, one-way Google Forms, and fragmented email chains with a transparent, role-scoped maintenance workflow: **Submitted → Acknowledged → Assigned → In Progress → Awaiting Verification → Student-Verified Closed** (with Reopen, Reject, Duplicate Support, Immutable Audit Trail, Hybrid Auth, and Privacy-Safe Public Sharing).

- **Live Deployment:** https://hosteloop.vercel.app/login
- **Project Documentation:** [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- **Verification & Test Checklist:** [docs/TEST_CHECKLIST.md](docs/TEST_CHECKLIST.md)

---


## Portal Screenshots

| Login & Hybrid Auth | Hosteller Portal | Warden Console | Maintainer Workspace | Public Share Tracker | Sidebar Navigation |
| :---: | :---: | :---: | :---: | :---: | :---: |
| <img src="https://github.com/user-attachments/assets/81365c3a-35e3-4e5b-9039-5905ceb7d014" alt="Login and hybrid authentication" width="180"> | <img src="https://github.com/user-attachments/assets/a4961e70-9aaf-4b03-a49a-09738bf92c81" alt="Hosteller portal" width="110"> | <img src="https://github.com/user-attachments/assets/f5177fd2-fb17-405b-b66f-586880c03049" alt="Warden console" width="180"> | <img src="https://github.com/user-attachments/assets/70d35998-105a-470f-be94-a06566234233" alt="Maintainer workspace" width="110"> | <img src="https://github.com/user-attachments/assets/afae4f0b-98ea-47a9-9198-d97511a5f1ab" alt="Public complaint tracker" width="110"> | <img src="https://github.com/user-attachments/assets/5a5e839d-459b-41dc-8736-9b4da1e97bdf" alt="Responsive sidebar navigation" width="180"> |


---

## Implemented Features

### 1. Hybrid Authentication & Authoritative RBAC
- **Email/Password Sign In (`POST /api/auth/login`):** Uses Node's built-in `crypto` (`scryptSync`, random 16-byte salt stored as `salt:hash`, and `timingSafeEqual`). Wrong password, missing user, or demo account submitted without password all return the same generic `401` `"Invalid email or password"`.
- **Hosteller-Only Self Sign Up (`POST /api/auth/register`):** Validates `name`, `email`, `password` (min 8 chars), `block`, `floor`, and `room`; **always hardcodes `role = 'HOSTELLER'` server-side** (ignoring any client-supplied role); blocks `@hostelloop.demo` emails (`400`); returns `409 Conflict` for duplicates; sets the signed `HttpOnly` cookie and redirects to `/hosteller`.
- **One-Click Demo Accounts (`demo: true`):** Strictly restricted to the 5 seeded `@hostelloop.demo` emails (`403` for any other email); optionally disabled via `DISABLE_DEMO_LOGIN=true` (server) and `NEXT_PUBLIC_DISABLE_DEMO_LOGIN=true` (UI).
- **Signed Sessions (`src/lib/auth.ts`):** HMAC-SHA256 `HttpOnly`, `SameSite=Lax` cookie signed with `SESSION_SECRET` (required in production — no hardcoded fallback). Every request verifies the signature and fetches the live role and `is_active` flag from PostgreSQL. Uses `await io()` from `next/cache` to preserve Next.js 16 Cache Components / Partial Prefetching compatibility without weakening expiry verification.

### 2. Core Workflow & Backend Hardening
- **Strict Role Transitions (`PATCH /api/complaints/[id]`):**
  - **Maintainer:** Only `IN_PROGRESS` or `AWAITING_VERIFICATION` (mandatory remarks) on assigned tickets. Blocked from `CLOSED` / `REJECTED` / `FORCE_CLOSE` (`403`).
  - **Hosteller:** Only reporter can move `AWAITING_VERIFICATION` → `CLOSED` or `REOPENED` (mandatory reason, min 5 chars).
  - **Warden:** Acknowledge, update priority, assign/reassign (`assignments` row + `due_at`), escalate, reject spam (`REJECTED` w/ reason), or explicit `FORCE_CLOSE` override (`AWAITING_VERIFICATION` only, mandatory reason).
- **Optimistic Concurrency:** Atomic `WHERE id = $1 AND version = $2` returning `409 Conflict` on stale updates (with role/ownership `403` checked first to prevent version probing).
- **Duplicate Prevention & Spam Guard:** Live `?checkDuplicate=true&category=&block=&floor=` lookup + idempotent `POST /api/complaints/[id]/support` (`+1 affected`). Max 5 active complaints per Hosteller (`429 Too Many Requests`).
- **Reporter Anonymisation:** All `MAINTAINER` responses return `"Student (Anonymised)"`, null out `reporter_id` / `reporter_email`, and scrub hosteller names inside `activity` and `task_updates`.
- **Hardened Photo Uploads (`POST /api/upload`):** JPEG/PNG/WebP only, 3 MB limit, plus binary magic-byte signature validation into Supabase Storage (`complaint-photos`). Complaint `photo_url` values must use `http://` or `https://`.
- **Single-Query Analytics (`GET /api/analytics`):** DB-computed totals, status/category/priority/block counts, average acknowledgement & resolution hours, overdue count, and maintainer workload.

### 3. Complete Portals & Public Share Tracker
- **`/` & `/login`:** Role-aware redirect and mobile-first (390px) tabbed **Sign In** / **Create Student Account (Hosteller-only)** + **One-Click Demo Accounts**.
- **Hosteller Portal (`/hosteller`, `/report`, `/complaints`, `/complaints/[id]`, `/announcements`, `/profile`):** Dashboard greeting & KPIs (`X/5` quota), icon-based category picker with live 500-char description counter, photo upload validation, live duplicate detection + `+1 affected`, Safety & Security privacy/non-emergency notice, filterable complaint cards, combined `complaint_activity` + `task_updates` timeline with completion photos, comments, **Copy Status Link** (with clipboard fallback), **Verify & Close** / **Reopen Issue** with `409` reload prompt, Announcements filter pills (`All`, `Maintenance`, `Mess`, `General`), and Profile with local demo notification toggles + logout.
- **Warden Console (`/warden`, `/complaints`, `/complaints/[id]`, `/assignments`, `/analytics`, `/announcements`):** Dashboard KPIs & urgent/overdue queue, searchable/filterable complaint table (desktop) & cards (mobile) with `REJECTED` tab, local-timezone due-date assignment/reassignment, separate `ACKNOWLEDGE` vs `UPDATE_PRIORITY`, escalation, spam reject, audited `FORCE_CLOSE` override, maintainer updates/photos, comments, share link copy, `409` reload banner, 14-day horizontally scrollable trend & workload cards, and announcements publisher.
- **Maintainer Workspace (`/maintainer`, `/tasks`, `/tasks/[id]`, `/tasks/[id]/update`, `/history`, `/profile`):** Full responsive mobile-first workspace with thumb-reach bottom nav, prioritized dashboard, location/floor planner, alert centre & live polling notices, task detail showing `"Student (Anonymised)"`, **In Progress / On Hold / Mark Work Completed (`AWAITING_VERIFICATION`)** flow with checklists, client-side photo shrinking & drafts (disabled for private tasks), `409` conflict diff keeping unsent text, completion history, and local display/alert preferences + logout.
- **Public WhatsApp Share Tracker (`/track/[ticketCode]` & `GET /api/track/[ticketCode]`):** Read-only public page exposing **only** `ticket_code`, `title`, `category`, `block`, `floor`, `priority`, `status`, `affected_count`, timestamps, and scrubbed status milestones. Never returns reporter identity, room number, description, staff name, or internal comments. Sensitive tickets (`is_sensitive = true`) return `404`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Turbopack, Cache Components)
- **UI:** React 19, Tailwind CSS v4, `lucide-react`, Plus Jakarta Sans and JetBrains Mono (`next/font/google`)
- **Validation:** Zod v4
- **Database & Storage:** Supabase (PostgreSQL + Storage) via `@supabase/supabase-js`

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Initialize Supabase database & storage:**
   - Open your Supabase project's **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql).
   - Then run the non-destructive auth migration [`supabase/migrations/001_add_password_auth.sql`](supabase/migrations/001_add_password_auth.sql) (`ALTER TABLE public.users ADD COLUMN IF NOT EXISTS password_hash TEXT;`).
3. **Configure environment variables:**
   ```bash
   cp .env.example .env.local
   ```
   Keys in [`.env.example`](.env.example):
   - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Optional/reserved (current API routes query Supabase strictly server-side using `SUPABASE_SERVICE_ROLE_KEY`)
   - `SUPABASE_SERVICE_ROLE_KEY` — Server-only service role key (never exposed to browser)
   - `SESSION_SECRET` — Strong random string (**required in production** — set in both `.env.local` and Vercel)
   - `DISABLE_DEMO_LOGIN` — Optional server-side kill-switch (`"true"` rejects demo login with `403`)
   - `NEXT_PUBLIC_DISABLE_DEMO_LOGIN` — Optional UI flag (`"true"` hides the demo account cards on `/login`)
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (redirects to `/login`).
5. **Verify lint & build:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Demo Login Credentials

All accounts below are **fictional demo accounts** seeded by `supabase/schema.sql`. Click any profile card on `/login` to sign in via demo mode.

> **Staff provisioning note:** Self-registration (`/api/auth/register`) strictly creates **`HOSTELLER`** accounts only. `WARDEN` and `MAINTAINER` staff accounts are provisioned directly by hostel administrators in the database rather than through self-signup.

| Role | Full Name | Email | Block / Dept |
| :--- | :--- | :--- | :--- |
| `HOSTELLER` | Aarav Sharma | `student@hostelloop.demo` | Block A • Floor 3 • Room A-304 |
| `HOSTELLER` | Riya Nair | `student2@hostelloop.demo` | Block A • Floor 3 • Room A-308 |
| `WARDEN` | Dr. Suresh Rao | `warden@hostelloop.demo` | Admin Block • Room W-101 |
| `MAINTAINER` | Ramesh Kumar | `plumber@hostelloop.demo` | Plumbing Department |
| `MAINTAINER` | Kiran Verma | `electrician@hostelloop.demo` | Electrical Department |

---

## Known Limitations, Privacy & Non-Emergency Scope

- **Non-Emergency Scope:** HosteLoop is strictly for **non-emergency hostel maintenance** and does **not** replace official campus fire, medical, ragging, or security emergency channels. Sensitive tickets (`is_sensitive = true`) are hidden from public feeds, duplicate checks, and `/track/[ticketCode]`.
- **Hybrid Demo Auth:** Email/password auth is implemented for student accounts via `scryptSync` + `timingSafeEqual`; seeded `@hostelloop.demo` accounts remain passwordless for judging and should be disabled via `DISABLE_DEMO_LOGIN=true` in real campus rollouts. Password reset, email verification, and campus SSO/MFA are not included yet.
- **Partial Adoption:** Peers without accounts can view live status via `/track/[ticketCode]`, but submitting tickets, adding `+1 affected`, and verifying closures require signing in.
- **Admin Override:** Wardens can `FORCE_CLOSE` only `AWAITING_VERIFICATION` tickets with a mandatory audit-logged reason (prevents stuck tickets if a student leaves campus).
- **Local UI Preferences:** Notification and display toggles in Hosteller/Maintainer Profile pages are stored in browser `localStorage` only (no outbound email/SMS/push yet).
- **10× Scaling Notes:** Move `/api/analytics` to SQL materialized views; add cursor pagination to `GET /api/complaints`; replace random 4-digit `HST-XXXX` codes (9,000 cap) with a PostgreSQL sequence or base32 codes; add edge rate limiting and `pg_trgm` search indexing; add Supabase Realtime / webhook notifications.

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
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) — primary UI font, loaded via `next/font/google`.
- [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) — monospace font for code and technical identifiers, loaded via `next/font/google`.
- Both fonts use the SIL Open Font License 1.1.

---

## AI Tool Disclosure

This project was developed with assistance from:
- **Google Antigravity** — architecture scaffolding, SQL schema/migrations/seed data, hybrid auth & RBAC hardening, REST APIs, public share tracker, Hosteller Portal, integration audits, documentation, and lint/build verification.
- **GitHub Copilot** — inline code completion and iterative editing assistance.
- **Claude Code** — Maintainer Workspace, browser testing, project report, and README setup fixes.
- **ChatGPT** — review feedback on the Hosteller and Maintainer portals.

All generated code, RBAC rules, privacy checks, and documentation were reviewed by the team before submission.

---

## Team Roles

- **Mohammed Dil Barash ([@dilbarash](https://github.com/dilbarash)):** Database schema & migrations, auth/RBAC helpers & hybrid auth, REST APIs & security hardening, shared UI components, public `/track/[ticketCode]` tracker, final integration audit, and documentation.
- **Prasanna RDL ([@prasanna-0806](https://github.com/prasanna-0806)):** Hosteller Portal (`src/app/hosteller/`, `src/components/hosteller/`).
- **Baswa Vinaya Sangeeta Lahari ([@bvslahari007](https://github.com/bvslahari007)):** Warden Console (`src/app/warden/`, `src/components/warden/`).
- **Mahaboob Ali Mohamed ([@MohamedAli077](https://github.com/MohamedAli077)):** Maintainer Workspace (`src/app/maintainer/`, `src/components/maintainer/`).
