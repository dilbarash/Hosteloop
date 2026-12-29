# HostelLoop — Project Documentation (Round 1)

## 1. Chosen Workflow & Exact Users

**Workflow:** Non-emergency hostel maintenance complaint resolution — from initial student report, through warden triage and technician assignment, to **student-verified closure** (or reopen).

**Exact Users (3 frozen RBAC roles):**
1. **Hosteller (`HOSTELLER`)** — Hostel residents who submit room/corridor complaints with optional photo evidence, check for open duplicates on the same floor before filing, add "+1 I have this issue too" support, browse non-sensitive floor issues and announcements, comment on their own tickets, share read-only WhatsApp tracking links, and verify completed repairs (`CLOSED`) or reopen unsatisfactory fixes (`REOPENED` with reason).
2. **Warden (`WARDEN`)** — Hostel administrators who monitor dashboard KPIs and urgent/overdue tickets, triage incoming complaints, acknowledge and set priority (`LOW` / `MEDIUM` / `HIGH`), assign or reassign maintainers with local-timezone `due_at` deadlines, escalate urgent tickets, reject spam/invalid reports (`REJECTED` with reason), post audience-scoped announcements, review DB-computed analytics, and execute explicit audited overrides (`FORCE_CLOSE` on `AWAITING_VERIFICATION` only, mandatory reason).
3. **Maintainer (`MAINTAINER`)** — Trade staff (e.g., Plumbing, Electrical) who see only their assigned tickets with anonymised reporter identities, log progress remarks (`IN_PROGRESS`), upload completion proof photos, and mark repairs ready for student verification (`AWAITING_VERIFICATION` with mandatory completion remarks). Maintainers **cannot** close or reject tickets.

---

## 2. Why WhatsApp Groups, Google Forms, and Emails Fail

| Channel | Core Failure Modes in Hostel Maintenance |
| :--- | :--- |
| **WhatsApp Groups** | Reports get buried under memes/notices; no unique ticket ID; repeated messages for the same leak create noise; no ownership, deadline, or resolution proof; personal phone numbers and room complaints are exposed to the entire hostel. |
| **Google Forms / Sheets** | One-way intake only — students cannot see live status or whether a technician was assigned; duplicates proliferate because nobody sees open tickets on their floor; sheets lack role-based access control, optimistic locking, and an immutable audit trail; admins accidentally mark jobs "Done" before residents verify. |
| **Emails** | Slow back-and-forth threads fragmented across Wardens and contractors; no structured priority/category/block/floor fields for analytics; hard to compute SLA overdue counts or maintainer workload; no self-service reopen flow. |

**How HostelLoop fixes this:** Structured ticket lifecycle, duplicate prevention with shared affected counts, student-owned closure verification, role-scoped APIs with reporter anonymisation, immutable activity logging, and a privacy-scrubbed public share link (`/track/[ticketCode]`) for WhatsApp partial adoption.

---

## 3. Architecture & Data Model

### System Architecture
- **Frontend & API Layer:** Next.js 16 (App Router, TypeScript, Tailwind CSS v4) with `cacheComponents: true` and `<Suspense>`-wrapped dynamic Server Components across `/login`, `/hosteller`, `/warden/*`, `/maintainer`, and `/track/[ticketCode]`.
- **Backend Authority:** All database and storage operations run server-side in Next.js Route Handlers via `SUPABASE_SERVICE_ROLE_KEY`. Browser clients never query Supabase directly.
- **Authentication & RBAC:** Demo login sets an HMAC-SHA256 signed, `HttpOnly`, `SameSite=Lax` cookie storing only `{ userId, iat, exp }`. Every request verifies the signature (`crypto.timingSafeEqual`) and re-fetches the authoritative `role` and `is_active` flag from PostgreSQL. Client-supplied roles are never trusted.
- **Media Storage:** Authenticated `POST /api/upload` validates MIME type, 3 MB size cap, and binary magic bytes (JPEG, PNG, WebP) before uploading to the `complaint-photos` Supabase Storage bucket.
- **Analytics Engine:** `GET /api/analytics` (Warden only) computes totals, status/category/priority/block breakdowns, average acknowledgement hours (from `complaint_activity`), average resolution hours, overdue tickets, and maintainer workload server-side without client N+1 request loops.
- **Public Share Tracker:** `GET /api/track/[ticketCode]` and `/track/[ticketCode]` expose a strict allowlist of non-PII fields and scrubbed status milestones so students can share live progress on WhatsApp without exposing personal data or requiring peers to register.

```text
Browser (Hosteller / Warden / Maintainer / WhatsApp Viewer)
        │
        ▼
Next.js 16 App Router (Server Components + REST Route Handlers)
  ├─ Auth & RBAC (HMAC HttpOnly Cookie + DB role lookup)
  ├─ Strict Lifecycle State Machine & Optimistic Concurrency (version)
  ├─ Privacy Scrubber ("Student (Anonymised)" + /api/track allowlist)
  ├─ Single-Query Analytics (/api/analytics)
  └─ Upload Validator (MIME + 3 MB + magic-byte signature check)
        │
        ▼
Supabase PostgreSQL (7 tables, CHECK constraints, RLS) + Storage (complaint-photos)
```

### PostgreSQL Data Model (`supabase/schema.sql`)

| Table | Purpose | Key Constraints / Columns |
| :--- | :--- | :--- |
| `users` | Accounts for all 3 roles | `role CHECK ('HOSTELLER','WARDEN','MAINTAINER')`, unique `email`, `department` for maintainers |
| `complaints` | Core ticket record | Unique `ticket_code` (`HST-XXXX`), FK `reporter_id` & `current_assignee_id`, `status` / `priority` / `category` `CHECK` constraints, `version` (optimistic lock), `affected_count`, `is_sensitive`, `due_at`, `closed_at` |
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

1. **Duplicate reports on the same floor:** Hosteller modal debounces `GET /api/complaints?checkDuplicate=true&category=...&block=...&floor=...` and lets residents merge support via `POST /api/complaints/[id]/support` (`UNIQUE (complaint_id, user_id)` + atomic RPC `increment_complaint_affected_count`).
2. **Concurrent edits across roles/tabs:** Every `PATCH /api/complaints/[id]` requires `version` and executes `UPDATE ... WHERE id = $1 AND version = $2`. Stale updates return `409 Conflict` and display an explicit reload prompt in Hosteller, Warden, and Maintainer UIs. Ownership/role `403` checks execute *before* the version check to prevent version probing.
3. **Premature ticket closure by staff:** Maintainers sending `status: "CLOSED"`, `status: "REJECTED"`, or `action: "FORCE_CLOSE"` receive `403 Forbidden`. Completion requires `AWAITING_VERIFICATION` with mandatory remarks.
4. **Student spam flooding:** `POST /api/complaints` caps each Hosteller at 5 active tickets (`429 Too Many Requests`), mirrored in the Hosteller Portal quota banner (`X/5`), while Wardens can reject spam tickets with a mandatory reason.
5. **Maintainer privacy leakage:** Every `MAINTAINER` API response replaces reporter identity with `"Student (Anonymised)"`, nulls `reporter_id`/`reporter_email`, and scrubs `HOSTELLER` entries in `complaint_activity` and `task_updates`.
6. **Spoofed file uploads & bad URLs:** `/api/upload` checks MIME type, 3 MB limit, and binary magic bytes (JPEG/PNG/WebP). Complaint `photo_url` values must use `http://` or `https://`.
7. **Unregistered peers on WhatsApp:** `/track/[ticketCode]` shares live status and generic milestones publicly with zero PII (`room_number`, `description`, reporter, staff, and internal comments omitted). Sensitive tickets (`is_sensitive = true`) return `404`.
8. **Timezone drift on assignment due dates:** Warden `ComplaintActions` converts UTC ISO timestamps to local `datetime-local` values and back to ISO strings on save, preventing unintended +5:30 IST shifts.

---

## 5. Honest Limits & Trade-offs

- **Partial Adoption:** Not every student registers immediately. Public `/track/[ticketCode]` links bridge WhatsApp groups, though only registered Hostellers can submit complaints, add "+1 affected", or verify closures.
- **Misuse & False Reopens:** The 5-active-ticket cap reduces spam and mandatory reopen reasons deter careless bouncing, but a determined resident could still dispute valid repairs. Wardens retain audited `REJECT` and `FORCE_CLOSE` overrides to resolve deadlocks.
- **Admin Override Trust:** `FORCE_CLOSE` lets a Warden close an `AWAITING_VERIFICATION` ticket (e.g., if a student departs for vacation without closing). This trades strict student-only closure for operational liveness — mitigated by mandatory reason text and immutable `complaint_activity` logging.
- **Non-Emergency Scope:** HostelLoop is strictly **not** for fire, medical, ragging, assault, or active security emergencies. Sensitive safety issues (`is_sensitive = true`) stay hidden from public feeds, duplicate checks, and `/track/[ticketCode]`, and every shell/login/tracker view carries an emergency disclaimer.
- **Demo Authentication Only:** Login currently uses email-only selection against 5 seeded demo users. Real deployment should adopt campus SSO / Supabase Auth + MFA.

---

## 6. What Breaks First at 10× Scale

1. **In-Memory Analytics Aggregation (`/api/analytics`):** Loads `complaints` and `ACKNOWLEDGED` rows into Node memory; at 50k+ tickets move to PostgreSQL aggregate/materialized views.
2. **Unpaginated Lists (`GET /api/complaints`):** Switch to cursor-based pagination and composite indexes.
3. **4-Digit Random Ticket Codes (`HST-1000`–`HST-9999`):** Only 9,000 codes exist; replace with a PostgreSQL sequence or base32/alphanumeric codes (`HST-XXXXXXXX`) before hitting ~5,000 tickets.
4. **Missing Edge Rate Limiting & Auth Caching:** Add Redis/edge rate limiting on `/api/auth/login`, `/api/track/[ticketCode]`, and `/api/upload`, plus short-TTL session caching with revocation.
5. **Search & Media Lifecycle:** Replace `ilike '%...%'` with `pg_trgm`/full-text search and run a scheduled sweep for orphaned photos in `complaint-photos`.
6. **Manual Refresh vs. Real-Time Alerts:** Add email/WhatsApp/push webhooks or Supabase Realtime subscriptions so status updates push automatically.
