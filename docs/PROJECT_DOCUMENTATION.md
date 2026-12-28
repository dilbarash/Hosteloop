# HostelLoop — Project Documentation (Round 1)

## 1. Chosen Workflow & Exact Users

**Workflow:** Non-emergency hostel maintenance complaint resolution — from initial student report, through warden triage and technician assignment, to **student-verified closure** (or reopen).

**Exact Users (3 frozen RBAC roles):**
1. **Hosteller (`HOSTELLER`)** — Hostel residents who report room/corridor maintenance issues, check for existing open issues on the same floor to avoid duplicates, add "+1 I have this issue too" support, comment on their own tickets, and verify completed repairs (`CLOSED`) or reopen unsatisfactory fixes (`REOPENED` with reason).
2. **Warden (`WARDEN`)** — Hostel administrators who triage incoming tickets, acknowledge issues, set priority (`LOW` / `MEDIUM` / `HIGH`), assign/reassign maintainers with `due_at` deadlines, escalate urgent tickets, reject spam (`REJECTED` with reason), post announcements, monitor DB-computed analytics, and perform explicit audited overrides (`FORCE_CLOSE` on `AWAITING_VERIFICATION` only, with mandatory reason).
3. **Maintainer (`MAINTAINER`)** — Trade staff (e.g., Plumbing, Electrical) who view only their assigned tickets with anonymised reporter identities, log progress remarks (`IN_PROGRESS`), and mark repairs ready for student verification (`AWAITING_VERIFICATION` with mandatory completion remarks). Maintainers **cannot** close or reject tickets.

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
- **Frontend & API Layer:** Next.js 16 (App Router, TypeScript, Tailwind CSS) with `cacheComponents: true` and `Suspense`-wrapped dynamic Server Components.
- **Backend Authority:** All database and storage operations execute server-side in Next.js API Route Handlers using `SUPABASE_SERVICE_ROLE_KEY`. Browser clients never query Supabase directly.
- **Authentication & RBAC:** Demo login sets an HMAC-SHA256 signed, `HttpOnly`, `SameSite=Lax` cookie storing only `{ userId, iat, exp }`. Every request verifies the signature (`crypto.timingSafeEqual`) and re-fetches the user's authoritative `role` and `is_active` status from PostgreSQL. Client-supplied roles are never trusted.
- **Media Storage:** Authenticated `POST /api/upload` validates MIME type, 3 MB size cap, and binary magic bytes (JPEG, PNG, WebP) before uploading to the `complaint-photos` Supabase Storage bucket.
- **Public Share Tracker:** `GET /api/track/[ticketCode]` and `/track/[ticketCode]` expose a strict allowlist of non-PII fields and scrubbed status milestones so students can paste a live tracking link into WhatsApp groups without exposing personal data or requiring peers to register.

```text
Browser (Hosteller / Warden / Maintainer / WhatsApp Viewer)
        │
        ▼
Next.js 16 App Router (Server Components + REST Route Handlers)
  ├─ Auth & RBAC Middleware (HMAC HttpOnly Cookie + DB role lookup)
  ├─ Strict Lifecycle State Machine & Optimistic Concurrency (version)
  ├─ Privacy Scrubber ("Student (Anonymised)" + /api/track allowlist)
  └─ Upload Validator (MIME + 3 MB + magic-byte signature check)
        │
        ▼
Supabase PostgreSQL (7 tables, CHECK constraints, RLS) + Storage (complaint-photos)
```

### PostgreSQL Data Model (`supabase/schema.sql`)

| Table | Purpose | Key Constraints / Columns |
| :--- | :--- | :--- |
| `users` | Accounts for all 3 roles | `role CHECK ('HOSTELLER','WARDEN','MAINTAINER')`, unique `email`, `department` for maintainers |
| `complaints` | Core ticket record | Unique `ticket_code` (`HST-XXXX`), FK `reporter_id` & `current_assignee_id`, `status` & `priority` & `category` `CHECK` constraints, `version` (optimistic lock), `affected_count`, `is_sensitive`, `due_at`, `closed_at` |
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

1. **Duplicate reports on the same floor:** `GET /api/complaints?checkDuplicate=true&category=...&block=...&floor=...` surfaces open non-sensitive complaints; `POST /api/complaints/[id]/support` uses `UNIQUE (complaint_id, user_id)` and an atomic SQL RPC (`increment_complaint_affected_count`) so double-taps cannot double-count.
2. **Concurrent edits by Warden and Maintainer:** Every `PATCH /api/complaints/[id]` requires `version` and executes `UPDATE ... WHERE id = $1 AND version = $2`. Stale updates return `409 Conflict`. Unauthorized role/ownership checks run *before* the version check so attackers cannot probe ticket version numbers.
3. **Premature ticket closure by staff:** Maintainers sending `status: "CLOSED"`, `status: "REJECTED"`, or `action: "FORCE_CLOSE"` are rejected server-side with `403 Forbidden`. Completion requires `AWAITING_VERIFICATION` with mandatory remarks.
4. **Student spam flooding:** `POST /api/complaints` counts active tickets (`SUBMITTED`, `ACKNOWLEDGED`, `ASSIGNED`, `IN_PROGRESS`, `AWAITING_VERIFICATION`, `REOPENED`) per reporter and rejects a 6th active ticket with `429 Too Many Requests`.
5. **Maintainer privacy leakage:** Every `MAINTAINER` API response replaces reporter identity with `"Student (Anonymised)"`, nulls `reporter_id`/`reporter_email`, and scrubs `HOSTELLER` entries in `complaint_activity` and `task_updates`.
6. **Spoofed file uploads & bad URLs:** `/api/upload` checks MIME type, 3 MB limit, *and* binary magic bytes (JPEG/PNG/WebP). Complaint `photo_url` values must use `http://` or `https://`.
7. **Unregistered peers on WhatsApp:** `/track/[ticketCode]` shares live status and generic milestones publicly with zero PII (`room_number`, `description`, reporter, staff, and internal comments omitted). Sensitive tickets (`is_sensitive = true`) return `404`.

---

## 5. Honest Limits & Trade-offs

- **Partial Adoption:** Not every student will register on day one. The `/track/[ticketCode]` public link bridges WhatsApp sharing, though only registered Hostellers can submit complaints, add "+1 affected", or verify closures.
- **Misuse & False Reopens:** Rate-limiting to 5 active tickets reduces spam, and mandatory reopen reasons deter careless bouncing, but a determined resident could still abuse reopens or fake urgency. Wardens retain audited `REJECT` and `FORCE_CLOSE` overrides to break deadlocks.
- **Admin Override Trust:** `FORCE_CLOSE` intentionally allows a Warden to close an `AWAITING_VERIFICATION` ticket (e.g., if a student leaves for vacation and never verifies). This trades strict student-only closure for operational liveness — mitigated by mandatory reason text and immutable `complaint_activity` logging.
- **Non-Emergency Scope:** HostelLoop is strictly **not** for fire, medical, ragging, assault, or active security emergencies. Sensitive safety issues (`is_sensitive = true`) are excluded from public feeds, duplicate checks, and `/track/[ticketCode]`, and every shell/login/tracker page displays a clear emergency disclaimer.
- **Demo Authentication Only:** Login currently uses email-only selection against 5 seeded demo users with signed HTTP-only cookies. Real deployment would replace this with campus SSO / Supabase Auth + MFA + password/magic-link verification.

---

## 6. What Breaks First at 10× Scale

If HostelLoop scales from ~1 hostel (~200–500 students) to ~10+ hostels (5,000+ residents, tens of thousands of tickets):

1. **In-Memory Analytics Aggregation (`/api/analytics`):** Currently pulls all rows from `complaints` into Node.js memory to compute totals, categories, blocks, and average resolution time. At 50k+ rows this becomes slow and memory-heavy; fix with SQL aggregate views / materialized views or incremental summary tables.
2. **Unpaginated Complaint Lists (`GET /api/complaints`):** Returns full matching rows with no `limit`/`offset` or cursor pagination, plus an `.in("complaint_id", rows.map(...))` query for supporters. Fix with cursor pagination and composite indexes.
3. **Random 4-Digit Ticket Codes (`HST-1000`–`HST-9999`):** Only 9,000 unique codes exist! Above ~5,000 tickets, `23505` collision retries increase rapidly and eventually exhaust the space. Fix by switching to a PostgreSQL sequence or base32/alphanumeric code (`HST-XXXXXXXX`).
4. **In-Process Rate Limiting & Auth Lookups:** Each API request runs a DB query on `users` to verify the active role, and there is no Redis/edge rate limiter on `/api/auth/login`, `/api/track/[ticketCode]`, or `/api/upload`. Add edge rate limiting and short-TTL session caching (with revocation).
5. **Single-Bucket Uncleaned Storage & Missing Indexes on Search:** Wildcard `ilike '%...%'` search bypasses B-tree indexes (switch to `pg_trgm` or full-text search), and abandoned uploaded photos should be swept by a scheduled cleanup job.
6. **Notification Polling:** Without email/WhatsApp/push webhooks or Supabase Realtime subscriptions, students and maintainers must refresh manually to see status changes.
