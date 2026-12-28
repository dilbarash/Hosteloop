# HostelLoop — Hostel Maintenance & Accountability Portal

HostelLoop replaces chaotic WhatsApp complaint threads, one-way Google Forms, and fragmented email chains with a transparent, role-scoped maintenance workflow: **Submitted → Acknowledged → Assigned → In Progress → Awaiting Verification → Student-Verified Closed** (with Reopen, Reject, Duplicate Support, Audit Trail, and Privacy-Safe Public Sharing).

- **Live Deployment:** https://hosteloop.vercel.app/login *(update if final URL changes)*
- **Demo Video (2–5 min):** `[TODO: Add final demo video link]`
- **Documentation:** [docs/PROJECT_DOCUMENTATION.md](docs/PROJECT_DOCUMENTATION.md)
- **Verification Checklist:** [docs/TEST_CHECKLIST.md](docs/TEST_CHECKLIST.md)

---

## Portal Screenshots

| Login & Demo Picker | Hosteller Portal | Warden Console | Maintainer Workspace | Public Share Tracker |
| :---: | :---: | :---: | :---: | :---: |
| `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` | `[TODO: screenshot]` |

---

## Key Features Implemented

### Core Backend & Hardening (Member 1)
- **Authoritative RBAC Sessions:** HMAC-SHA256 signed `HttpOnly` demo cookie verified on every request against PostgreSQL `users` (`HOSTELLER`, `WARDEN`, `MAINTAINER`). Client-supplied roles are never trusted.
- **Strict Role Transitions (`PATCH /api/complaints/[id]`):**
  - Maintainers can only update assigned tickets to `IN_PROGRESS` or `AWAITING_VERIFICATION` (with required remarks) and are blocked from closing (`403 Forbidden`).
  - Only the reporting Hosteller can transition `AWAITING_VERIFICATION` → `CLOSED` or `REOPENED` (with reason).
  - Wardens can acknowledge, set priority, assign/reassign (creating `assignments` rows + `due_at`), escalate, reject spam (`REJECTED` with reason), or perform audited `FORCE_CLOSE` overrides on `AWAITING_VERIFICATION` only.
- **Optimistic Concurrency:** Atomic `WHERE id = $1 AND version = $2` updates returning `409 Conflict` on stale tabs (with role/ownership `403` checked first to prevent version probing).
- **Duplicate Prevention & Spam Guard:** `?checkDuplicate=true&category=...&block=...&floor=...` returns matching open non-sensitive complaints; `POST /api/complaints/[id]/support` records idempotent "+1 I have this issue too" counts. Hostellers are limited to 5 active complaints (`429 Too Many Requests`).
- **Reporter Anonymisation:** All `MAINTAINER` responses return `"Student (Anonymised)"` and hide reporter IDs/emails and hosteller identities in activity logs.
- **Hardened Photo Uploads (`POST /api/upload`):** JPEG/PNG/WebP only, 3 MB limit, plus binary magic-byte signature verification into Supabase Storage (`complaint-photos`).
- **Public WhatsApp Share Tracker (`/track/[ticketCode]` & `GET /api/track/[ticketCode]`):** Mobile-first read-only tracker returning only safe public fields and scrubbed status milestones (no reporter name/email, room number, staff identity, description, or internal comments). Sensitive tickets (`is_sensitive = true`) return `404`.
- **Shared UI Components (`src/components/shared/`):** `AppShell`, `StatusBadge`, `PriorityBadge`, `LifecycleStepper`, `EmptyState` styled with the HostelLoop palette (`#142B50`, `#1D4E89`, `#F1F4F8`, `#FFFFFF`, `#E8EEF8`).

### Current Status by Portal
- **`/login` & `/`:** Implemented (5 one-click demo logins + role-aware redirect).
- **`/track/[ticketCode]`:** Implemented (public read-only shareable tracker).
- **`/hosteller`, `/warden`, `/maintainer`:** Minimal placeholder pages using `AppShell` on this branch; full portal UIs are being developed in parallel by teammates.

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
   - This creates all 7 tables, `CHECK` constraints, indexes, the `updated_at` trigger, the `increment_complaint_affected_count` RPC, enables RLS, creates the `complaint-photos` storage bucket, and seeds the fictional demo accounts/records.
3. **Configure environment variables:**
   - Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):
     ```bash
     cp .env.example .env.local
     ```
   - Required variables in [`.env.example`](.env.example):
     - `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL
     - `SUPABASE_SERVICE_ROLE_KEY` — Server-only service role key (never exposed to browser)
     - `SESSION_SECRET` — Random secret used to sign the `HttpOnly` demo session cookie
4. **Run locally:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) (redirects cleanly to `/login`).
5. **Verify build & lint:**
   ```bash
   npm run lint
   npm run build
   ```

---

## Demo Login Credentials

All accounts below are **fictional demo accounts** seeded by `supabase/schema.sql`. No password is required in demo mode — click any account card on `/login`.

| Role | Full Name | Email | Block / Dept |
| :--- | :--- | :--- | :--- |
| `HOSTELLER` | Aarav Sharma | `student@hostelloop.demo` | Block A • Floor 3 • Room A-304 |
| `HOSTELLER` | Riya Nair | `student2@hostelloop.demo` | Block A • Floor 3 • Room A-308 |
| `WARDEN` | Dr. Suresh Rao | `warden@hostelloop.demo` | Admin Block • Room W-101 |
| `MAINTAINER` | Ramesh Kumar | `plumber@hostelloop.demo` | Plumbing Department |
| `MAINTAINER` | Kiran Verma | `electrician@hostelloop.demo` | Electrical Department |

> **Non-Emergency Notice:** HostelLoop is strictly for non-emergency hostel maintenance and does not replace official campus emergency, fire, medical, or security channels.

---

## API Overview

| Method & Endpoint | Access | Description |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Public | Demo login by seeded email; sets signed `HttpOnly` cookie |
| `POST /api/auth/logout` | Public | Clears session cookie |
| `GET /api/auth/me` | Authenticated | Returns current user verified from DB |
| `GET /api/complaints` | Authenticated | Role-scoped list; supports `?checkDuplicate=true&category=&block=&floor=` |
| `POST /api/complaints` | `HOSTELLER` | Creates ticket (`HST-XXXX`), enforces max 5 active (`429`) |
| `GET /api/complaints/[id]` | Role-scoped | Full detail, assignments, task updates, activity (anonymised for Maintainer) |
| `PATCH /api/complaints/[id]` | Role-scoped | Optimistic-locked transitions (`409` stale, `403` forbidden) |
| `POST /api/complaints/[id]/support` | `HOSTELLER` / `WARDEN` | Idempotent "+1 I have this issue too" counter |
| `POST /api/complaints/[id]/comments` | Owner / Assignee / Warden | Adds comment to `complaint_activity` |
| `POST /api/upload` | Authenticated | Uploads JPEG/PNG/WebP (`<= 3 MB`, magic-byte checked) |
| `GET /api/announcements` | Authenticated | Audience-filtered hostel notices |
| `POST /api/announcements` | `WARDEN` | Publishes new hostel announcement |
| `GET /api/analytics` | `WARDEN` | DB-computed totals, category/block breakdown, SLA & workload |
| `GET /api/maintainers` | `WARDEN` | Active maintainers with ticket counts |
| `GET /api/track/[ticketCode]` | Public | Privacy-safe read-only status & milestones (`404` for sensitive/missing) |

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

This project was developed with assistance from:
- **Google Antigravity** — scaffolding, database schema/seed generation, REST API hardening, public tracker implementation, documentation, and verification.
- **GitHub Copilot** — inline code completion and iterative editing assistance.

All generated code, security rules, RBAC guards, and documentation were reviewed by the team before submission.

---

## Team Role Breakdown

- **Member 1 (`[Name / GitHub]`):** Database schema & seed data, authentication/RBAC helpers, REST API routes & security hardening, shared UI components, public `/track/[ticketCode]` WhatsApp tracker, test checklist, documentation, and README.
- **Member 2 (`[Name / GitHub]`):** Hosteller Portal (`src/app/hosteller/`, `src/components/hosteller/`).
- **Member 3 (`[Name / GitHub]`):** Warden Console (`src/app/warden/`, `src/components/warden/`).
- **Member 4 (`[Name / GitHub]`):** Maintainer Workspace (`src/app/maintainer/`, `src/components/maintainer/`).
