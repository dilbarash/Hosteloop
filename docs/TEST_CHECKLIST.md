# HostelLoop — Verification & Test Checklist

Use this checklist before Round 2 demos and deployments to verify end-to-end workflows, edge cases, and server-side RBAC/concurrency guarantees.

> **Base URL examples below:** Replace `BASE_URL` with `http://localhost:3000` (local) or `https://hosteloop.vercel.app` (deployed).

---

## 1. Seeded Demo Accounts

| Role | Name | Email | Details |
| :--- | :--- | :--- | :--- |
| Hosteller | Aarav Sharma | `student@hostelloop.demo` | Block A • Floor 3 • Room A-304 |
| Hosteller | Riya Nair | `student2@hostelloop.demo` | Block A • Floor 3 • Room A-308 |
| Warden | Dr. Suresh Rao | `warden@hostelloop.demo` | Admin Block |
| Maintainer | Ramesh Kumar | `plumber@hostelloop.demo` | Plumbing Department |
| Maintainer | Kiran Verma | `electrician@hostelloop.demo` | Electrical Department |

---

## 2. Seven-Step End-to-End Water Supply Test

Tests the complete lifecycle across all three roles, including the **Reopen** path before final closure.

- [ ] **Step 1 — Hosteller submits complaint** (`student@hostelloop.demo`)
  - Log in as Aarav Sharma.
  - Submit a new **Plumbing** complaint for **Block A, Floor 3, Room A-304** (e.g., *"Water supply cut in Block A Floor 3"*).
  - Verify a unique `HST-XXXX` ticket code is assigned, status is `SUBMITTED`, `version` is `1`, and `complaint_activity` logs `CREATED`.
- [ ] **Step 2 — Warden acknowledges & triages** (`warden@hostelloop.demo`)
  - Log in as Dr. Suresh Rao.
  - Locate the ticket, acknowledge it (`ACKNOWLEDGED`), and set priority to `HIGH`.
  - Verify `version` increments to `2` and `ACKNOWLEDGED` is recorded in `complaint_activity`.
- [ ] **Step 3 — Warden assigns Maintainer with due date** (`warden@hostelloop.demo`)
  - Assign the ticket to **Ramesh Kumar (Plumbing)** with a future `due_at`.
  - Verify status moves to `ASSIGNED`, an active row is created in `assignments`, `version` increments to `3`, and `ASSIGNED` is logged in `complaint_activity`.
- [ ] **Step 4 — Maintainer starts work** (`plumber@hostelloop.demo`)
  - Log in as Ramesh Kumar.
  - Confirm reporter appears strictly as `"Student (Anonymised)"` (no Aarav name/email).
  - Update status to `IN_PROGRESS` with remarks (e.g., *"Inspecting riser valve on terrace"*).
  - Verify a row is created in `task_updates`, `version` increments to `4`, and `STATUS_CHANGED` is logged.
- [ ] **Step 5 — Maintainer completes repair (Awaiting Verification)** (`plumber@hostelloop.demo`)
  - Attempt to move to `AWAITING_VERIFICATION` **without** remarks -> confirm `400 Bad Request`.
  - Submit with valid remarks (e.g., *"Replaced jammed gate valve; flow restored"*).
  - Verify status is `AWAITING_VERIFICATION` (not `CLOSED`), `resolution_remarks` is saved, and `version` increments to `5`.
- [ ] **Step 6 — Hosteller reopens ticket (failure path)** (`student@hostelloop.demo`)
  - Log in as Aarav Sharma.
  - Attempt to reopen without a reason -> confirm `400 Bad Request`.
  - Reopen with reason *"Pressure is still dropping after 5 minutes"* -> confirm status becomes `REOPENED`, `closed_at` stays `null`, and `REOPENED` is logged in `complaint_activity`.
  - Have Warden reassign / Maintainer re-mark `AWAITING_VERIFICATION` with updated remarks.
- [ ] **Step 7 — Hosteller verifies & closes** (`student@hostelloop.demo`)
  - Click **Verify & Close** (`status: "CLOSED"`).
  - Verify status is `CLOSED`, `closed_at` is populated, and `VERIFIED_CLOSED` appears in `complaint_activity`.

---

## 3. Edge-Case & Guardrail Tests

- [ ] **Duplicate Detection + "+1 Affected" Merge**
  - As Riya (`student2@hostelloop.demo`), query `GET /api/complaints?checkDuplicate=true&category=Plumbing&block=A&floor=3`.
  - Confirm open ticket `HST-1001` is returned with `reporter_name: "Student (Anonymised)"`.
  - Call `POST /api/complaints/[id]/support` twice as the same user -> first call increments `affected_count` (`already_supported: false`); second call is **idempotent** (`already_supported: true`, count unchanged).
- [ ] **Optimistic Concurrency (`409 Conflict`)**
  - Load the same complaint in two tabs/sessions at version `V`.
  - Update in Tab A -> succeeds (`version` becomes `V + 1`).
  - Submit update in Tab B using stale `version: V` -> returns **`409 Conflict`** with refresh prompt.
- [ ] **Maintainer Blocked from Closing (`403 Forbidden`)**
  - As Ramesh (`plumber@hostelloop.demo`), send `PATCH /api/complaints/[id]` with `{ version, status: "CLOSED" }` (or `action: "FORCE_CLOSE"`).
  - Confirm **`403 Forbidden`** and database status remains unchanged.
- [ ] **Spam Guard (Max 5 Active Complaints)**
  - As one Hosteller, ensure 5 active complaints exist (`SUBMITTED`, `ACKNOWLEDGED`, `ASSIGNED`, `IN_PROGRESS`, `AWAITING_VERIFICATION`, `REOPENED`).
  - Attempt to submit a 6th complaint via `POST /api/complaints`.
  - Confirm rejection with **`429 Too Many Requests`**.
- [ ] **Reporter Anonymisation for Maintainers**
  - Inspect `GET /api/complaints` and `GET /api/complaints/[id]` while signed in as `MAINTAINER`.
  - Confirm `reporter_name` is `"Student (Anonymised)"`, `reporter_email` is `null`, `reporter_id` is `null`, and any `HOSTELLER` entries in `activity` have `actor_name: "Student (Anonymised)"` and `actor_id: null`.
- [ ] **Warden Force-Close Override**
  - Attempt `FORCE_CLOSE` on a complaint NOT in `AWAITING_VERIFICATION` -> confirm **`400`**.
  - Attempt `FORCE_CLOSE` on `AWAITING_VERIFICATION` without `reason` (or < 5 chars) -> confirm **`400`**.
  - Perform `FORCE_CLOSE` with mandatory `reason` -> status becomes `CLOSED`, `force_close_reason` saved, and `FORCE_CLOSED` logged in `complaint_activity`.
- [ ] **Upload Validation (`/api/upload`)**
  - Upload valid JPEG, PNG, or WebP `<= 3 MB` -> returns `201` with `{ url, path }`.
  - Upload GIF/PDF/TXT or spoofed `.jpg` with invalid magic bytes -> returns **`400`**.
  - Upload valid image `> 3 MB` -> returns **`400`**.
- [ ] **Public Share Tracker Privacy (`/track/[ticketCode]` & `/api/track/[ticketCode]`)**
  - Visit `/track/HST-1001` (lowercase `/track/hst-1001` also works) in an **incognito window** with no cookies.
  - Confirm `GET /api/track/HST-1001` returns **only**: `ticket_code`, `title`, `category`, `block`, `floor`, `priority`, `status`, `affected_count`, `created_at`, `updated_at`, and scrubbed `milestones` (`id`, `label`, `to_status`, `created_at`).
  - Confirm **absent** from JSON and HTML: reporter name/email/ID, `room_number`, maintainer name/ID, `description`, internal comments, `reopen_reason`, `rejection_reason`, `resolution_remarks`, `force_close_reason`.
  - Mark a complaint `is_sensitive = true` in Supabase and confirm `GET /api/track/[ticketCode]` returns **`404`**.

---

## 4. Live Round 2 Demo `curl` Snippets

Run these from a terminal to demonstrate backend enforcement live (uses a local cookie jar `/tmp/hl_cookies.txt`).

```bash
BASE_URL="http://localhost:3000"
# Seeded ticket HST-1003 is assigned to Ramesh Kumar (Plumbing)
COMPLAINT_ID="33333333-3333-4333-8333-333333333303"
```

### A. Maintainer blocked from closing (`403 Forbidden`)
```bash
# 1. Sign in as Maintainer (Ramesh Kumar)
curl -s -c /tmp/hl_cookies.txt -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"plumber@hostelloop.demo"}'

# 2. Verify reporter is anonymised in GET response
curl -s -b /tmp/hl_cookies.txt "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  | grep -o '"reporter_name":"[^"]*"'
# Expected: "reporter_name":"Student (Anonymised)"

# 3. Attempt forbidden CLOSED transition
curl -i -b /tmp/hl_cookies.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":3,"status":"CLOSED","remarks":"Trying to close directly"}'
# Expected: HTTP/1.1 403 Forbidden
```

### B. Stale version optimistic locking (`409 Conflict`)
```bash
# Send an outdated version number (e.g., version 1 when ticket is at version 3+)
curl -i -b /tmp/hl_cookies.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":1,"status":"IN_PROGRESS","remarks":"Stale tab update"}'
# Expected: HTTP/1.1 409 Conflict
```

### C. Public WhatsApp tracker privacy check (no cookie)
```bash
curl -i "$BASE_URL/api/track/hst-1001"
# Expected: HTTP/1.1 200 OK with safe fields only (no name, email, room_number, staff name, or comments)

curl -i "$BASE_URL/api/track/HST-9999"
# Expected: HTTP/1.1 404 Not Found
```

### D. DevTools Alternative (Browser Console)
While signed in as **Ramesh Kumar** on `/maintainer`, open DevTools Console and run:
```js
// 1. Expect 403 Forbidden
await fetch("/api/complaints/33333333-3333-4333-8333-333333333303", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ version: 3, status: "CLOSED" }),
}).then(async (r) => ({ status: r.status, body: await r.json() }));

// 2. Expect 409 Conflict
await fetch("/api/complaints/33333333-3333-4333-8333-333333333303", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ version: 1, status: "IN_PROGRESS", remarks: "Stale update" }),
}).then(async (r) => ({ status: r.status, body: await r.json() }));
```

### E. Warden-only endpoints blocked for Hosteller (`403 Forbidden`)
```bash
curl -s -c /tmp/hl_student.txt -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"student@hostelloop.demo"}'

curl -i -b /tmp/hl_student.txt "$BASE_URL/api/analytics"
# Expected: HTTP/1.1 403 Forbidden

curl -i -b /tmp/hl_student.txt "$BASE_URL/api/maintainers"
# Expected: HTTP/1.1 403 Forbidden
```
