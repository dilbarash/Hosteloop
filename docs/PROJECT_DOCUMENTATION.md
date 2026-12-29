# HostelLoop — Project Documentation (Round 1)

## 1. Chosen Workflow & Exact Users

**Workflow:** Non-emergency hostel maintenance complaint resolution — from initial student report, through warden triage and technician assignment, to **student-verified closure** (or reopen).

**Exact Users (3 frozen RBAC roles):**
1. **Hosteller (`HOSTELLER`)** — Hostel residents (self-registered via `/login` or demo accounts) who submit complaints with optional photo evidence, check open floor duplicates before filing, add `+1 affected` support, browse non-sensitive floor issues and published announcements, share read-only WhatsApp tracking links, and verify completed repairs (`CLOSED`) or reopen unsatisfactory fixes (`REOPENED` with reason).
2. **Warden (`WARDEN`)** — Admin-provisioned hostel administrators who monitor dashboard KPIs and urgent/overdue tickets, acknowledge and update priority (`LOW` / `MEDIUM` / `HIGH`), assign/reassign maintainers with local-timezone `due_at` deadlines, escalate urgent tickets, reject spam/invalid reports (`REJECTED` w/ reason), publish audience-scoped announcements, monitor DB-computed analytics, and execute audited `FORCE_CLOSE` overrides (`AWAITING_VERIFICATION` only, mandatory reason).
3. **Maintainer (`MAINTAINER`)** — Admin-provisioned trade staff (e.g., Plumbing, Electrical) who view only their assigned tickets with anonymised reporter identities, plan work by location/floor, log progress or on-hold updates (`IN_PROGRESS`), upload completion proof photos (disabled for sensitive tickets), and submit repairs for student verification (`AWAITING_VERIFICATION` with mandatory remarks). Maintainers **cannot** close or reject tickets.

---

## 2. Why WhatsApp Groups, Google Forms, and Emails Fail

| Channel | Core Failure Modes in Hostel Maintenance |
| :--- | :--- |
| **WhatsApp Groups** | Reports get buried under chat noise; no unique ticket ID; duplicate messages proliferate; no ownership, deadline, or proof of repair; phone numbers and personal complaints are exposed to the whole hostel. |
| **Google Forms / Sheets** | One-way intake only — students cannot see live status or assignments; duplicates multiply because open floor tickets are invisible; spreadsheets lack RBAC, optimistic locking, and immutable audit trails; staff accidentally mark jobs "Done" without student verification. |
| **Emails** | Slow fragmented threads across wardens and contractors; no structured fields for priority/category/block/floor analytics; no self-service reopen flow. |

**How HostelLoop fixes this:** Structured ticket lifecycle, live duplicate prevention with idempotent `+1 affected` support, student-owned verification closure, role-scoped APIs with reporter anonymisation, immutable activity logging, hybrid auth (Hosteller self-signup + admin-provisioned staff + optional demo mode), and a privacy-scrubbed public share link (`/track/[ticketCode]`) for WhatsApp partial adoption.

---

## 3. Architecture & Data Model

### System Architecture
- **Frontend & API Layer:** Next.js 16 (App Router, TypeScript, Tailwind CSS v4) with `cacheComponents: true` and `partialPrefetching: true`. Dynamic Server Components sit inside `<Suspense>` boundaries, and `getSessionUser()` calls `await io()` from `next/cache` before `verifySessionToken()` so `Date.now()` expiry checks never trigger prerender errors.
- **Backend Authority:** All database and storage operations execute server-side in Next.js Route Handlers via `SUPABASE_SERVICE_ROLE_KEY`. Browser clients never query Supabase directly.
- **Hybrid Authentication & RBAC:**
  - Password hashing uses Node's built-in `crypto` (`scryptSync`, random 16-byte salt stored as `salt:hash`, constant-time `timingSafeEqual`).
  - `POST /api/auth/register` hardcodes `role = 'HOSTELLER'`, rejects `@hostelloop.demo`, and returns `409` on duplicate emails.
  - `POST /api/auth/login` verifies passwords in standard mode (returning generic `401` `"Invalid email or password"` on missing user, null hash, missing password, or wrong password) and restricts `demo: true` strictly to the 5 seeded `@hostelloop.demo` accounts (gated by optional `DISABLE_DEMO_LOGIN=true`).
  - Session cookies are HMAC-SHA256 signed with `SESSION_SECRET` (`HttpOnly`, `SameSite=Lax`, required in production). Every request re-fetches the user's live `role` and `is_active` status from PostgreSQL.
- **Media Storage:** `POST /api/upload` checks MIME type, 3 MB limit, and binary magic bytes (JPEG, PNG, WebP) before uploading to `complaint-photos`. Maintainer uploads auto-shrink images client-side and stay disabled on private/sensitive tickets.
- **Single-Query Analytics:** `GET /api/analytics` (Warden only) computes totals, breakdowns, overdue counts, maintainer workload, and average acknowledgement/resolution hours server-side.
- **Public Share Tracker:** `GET /api/track/[ticketCode]` and `/track/[ticketCode]` return only non-PII fields and scrubbed generic status milestones (`404` for missing or `is_sensitive = true` tickets).

### PostgreSQL Data Model (`supabase/schema.sql` + `001_add_password_auth.sql`)

| Table | Purpose | Key Constraints / Columns |
| :--- | :--- | :--- |
| `users` | Accounts for all 3 roles | `role CHECK ('HOSTELLER','WARDEN','MAINTAINER')`, unique `email`, nullable `password_hash` (added via `001_add_password_auth.sql`), `department` for maintainers |
| `complaints` | Core ticket record | Unique `ticket_code` (`HST-XXXX`), FK `reporter_id` & `current_assignee_id`, `status`/`priority`/`category` `CHECK` constraints, `version`, `affected_count`, `is_sensitive`, `due_at`, `closed_at` |
| `complaint_supporters` | "I have this issue too" links | `UNIQUE (complaint_id, user_id)` for idempotency |
| `assignments` | Assignment history | FK `complaint_id`, `maintainer_id`, `assigned_by`, `due_at`, `is_active` |
| `task_updates` | Maintainer progress & completion notes | FK `complaint_id`, `author_id`, `status_after`, `remarks`, optional `photo_url` |
| `complaint_activity` | Immutable audit trail | FK `complaint_id`, `actor_id`, `actor_role`, `action`, `from_status`, `to_status`, `message`, `metadata` (JSONB) |
| `announcements` | Hostel office notices | `audience CHECK ('ALL','HOSTELLER','MAINTAINER','WARDEN')`, `is_pinned`, `expires_at` |

### Frozen Complaint Lifecycle
```text
SUBMITTED ─► ACKNOWLEDGED ─► ASSIGNED ─► IN_PROGRESS ─► AWAITING_VERIFICATION ─► CLOSED (by Hosteller)
   │                                         ▲                    │
   └──► REJECTED (by Warden w/ reason)       └───── REOPENED ◄────┘ (by Hosteller w/ reason)
                                                                  └─► CLOSED (Warden FORCE_CLOSE w/ reason)
```

---

## 4. Messy Edge Cases Handled

1. **Duplicate floor complaints:** Debounced `GET /api/complaints?checkDuplicate=true&category=...&block=...&floor=...` surfaces matching open non-sensitive tickets; `POST /api/complaints/[id]/support` uses `UNIQUE (complaint_id, user_id)` + atomic RPC `increment_complaint_affected_count`.
2. **Concurrent edits (`409 Conflict`):** Every `PATCH /api/complaints/[id]` checks ownership/role (`403`) *first*, then atomically updates `WHERE id = $1 AND version = $2`. Hosteller and Warden UIs display a reload banner; Maintainer UI preserves typed text and displays exact field-level diffs (`changesBetween`).
3. **Maintainer blocked from closing:** `updateTask()` only sends `START_WORK` or `MARK_AWAITING_VERIFICATION`. Direct API attempts to send `CLOSED`, `REJECTED`, or `FORCE_CLOSE` return `403`.
4. **Student spam guard:** `POST /api/complaints` enforces max 5 active complaints (`429 Too Many Requests`), mirrored by the Hosteller Portal quota counter (`X/5`); Wardens can reject spam tickets with a mandatory reason.
5. **Reporter anonymisation:** All `MAINTAINER` API responses replace reporter identity with `"Student (Anonymised)"`, null `reporter_id`/`reporter_email`, and scrub `HOSTELLER` entries in `complaint_activity` and `task_updates`.
6. **Spoofed uploads & bad URLs:** `/api/upload` verifies MIME type, 3 MB limit, and magic bytes (JPEG/PNG/WebP); `photo_url` requires `http://` or `https://`.
7. **Account enumeration & demo abuse:** Standard login returns the exact same `401` `"Invalid email or password"` for missing user, null `password_hash`, missing password, or wrong password. Self-signup rejects `@hostelloop.demo` and hardcodes `role = 'HOSTELLER'`. Demo login only accepts the 5 exact seeded emails and supports `DISABLE_DEMO_LOGIN=true`.
8. **WhatsApp partial adoption & privacy:** `/track/[ticketCode]` shares live status without exposing PII (`room_number`, `description`, reporter, staff, internal comments). Sensitive tickets return `404`.
9. **Local timezone due dates & hydration safety:** Warden converts UTC ISO timestamps to local `datetime-local` values cleanly; `getSessionUser()` uses `await io()` before `Date.now()`; client expiry/overdue checks avoid SSR `Date.now()` mismatches.

---

## 5. Honest Limits & Trade-offs

- **Partial Adoption:** Unregistered peers can track status via `/track/[ticketCode]`, but submitting tickets, adding `+1 affected`, and verifying closures require signing in.
- **Misuse & False Reopens:** The 5-active-ticket cap reduces spam and mandatory reopen reasons deter careless bouncing, though a determined user could still dispute valid work. Wardens keep audited `REJECT` and `FORCE_CLOSE` overrides to break deadlocks.
- **Admin Override Trust:** `FORCE_CLOSE` intentionally allows a Warden to close an `AWAITING_VERIFICATION` ticket (e.g., if a student leaves for vacation), trading strict student-only closure for operational liveness — mitigated by mandatory reason text and immutable audit logging.
- **Non-Emergency Scope:** HostelLoop does not handle fire, medical, ragging, or active security emergencies; sensitive issues are excluded from public views and every portal shows an emergency disclaimer.
- **Staff Provisioning & Auth Scope:** No self-signup for Wardens/Maintainers, no password reset flow, and no email verification / campus SSO yet. Seeded demo accounts remain passwordless unless `DISABLE_DEMO_LOGIN=true` is set.

---

## 6. What Breaks First at 10× Scale

1. **In-memory analytics (`/api/analytics`):** Move aggregations to PostgreSQL views / materialized views.
2. **Unpaginated complaint lists (`GET /api/complaints`):** Add cursor-based pagination and composite indexes.
3. **4-digit random ticket codes (`HST-1000`–`HST-9999`):** Only 9,000 codes exist; switch to a PostgreSQL sequence or alphanumeric/base32 codes (`HST-XXXXXXXX`).
4. **No edge rate limiting or session cache:** Add Redis/edge rate limiting on `/api/auth/login`, `/api/auth/register`, `/api/track/[ticketCode]`, and `/api/upload`, plus short-TTL session caching with revocation.
5. **Search & media cleanup:** Replace `ilike '%...%'` with `pg_trgm` / full-text search and sweep orphaned photos in `complaint-photos`.
6. **Manual polling vs. push alerts:** Replace client polling with Supabase Realtime or email/WhatsApp/push webhooks.
