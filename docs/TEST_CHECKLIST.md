# HostelLoop — Verification & Test Checklist

Use this checklist before Round 1/2 demos and deployments to verify end-to-end workflows, edge cases, mobile layouts (390px), and server-side RBAC/concurrency guarantees.

> Replace `BASE_URL` with `http://localhost:3000` (local) or your deployed Vercel URL.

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

## 2. Seven-Step End-to-End Water Supply Demo Walkthrough

Covers all three portals (`/hosteller` → `/warden` → `/maintainer` → `/hosteller`) including the **Reopen** failure path and final closure.

- [ ] **Step 1 — Hosteller submits complaint** (`student@hostelloop.demo` on `/hosteller`)
  - Click **New Complaint**, select **Plumbing**, **Block A**, **Floor 3**, **Room A-304**.
  - Notice live duplicate check surfaces open `HST-1001` (Floor 3 Plumbing leak).
  - Submit a new ticket (e.g., *"Water supply cut in Block A Floor 3"*) with optional photo upload.
  - Verify unique `HST-XXXX` code, status `SUBMITTED`, `Active Limit` increments (`X/5`), and `CREATED` appears in timeline.
- [ ] **Step 2 — Warden acknowledges & triages** (`warden@hostelloop.demo` on `/warden/complaints`)
  - Open the new ticket on `/warden/complaints/[id]`.
  - Select priority `HIGH` and click **Acknowledge & set priority**.
  - Verify status becomes `ACKNOWLEDGED` and `ACKNOWLEDGED` logs in activity.
- [ ] **Step 3 — Warden assigns Maintainer with due date** (`/warden/complaints/[id]`)
  - Choose **Ramesh Kumar • Plumbing**, pick a future local date/time, add assignment note, and click **Assign**.
  - Verify status becomes `ASSIGNED`, ticket appears on `/warden/assignments`, and due time does **not** shift after reload.
- [ ] **Step 4 — Maintainer starts work** (`plumber@hostelloop.demo` on `/maintainer`)
  - Open the assigned ticket.
  - Confirm reporter shows strictly **`Student (Anonymised)`** (no Aarav name/email).
  - Add remark *"Inspecting riser valve on terrace"* and click **Mark In Progress**.
  - Verify status becomes `IN_PROGRESS` and repair update appears under **Repair Updates**.
- [ ] **Step 5 — Maintainer completes repair (Awaiting Verification)** (`/maintainer`)
  - Confirm **Awaiting Verification** button stays disabled until remarks are at least 3 chars (and API returns `400` if forced empty).
  - Add completion remark *"Replaced jammed gate valve; flow restored"* (optional proof photo) and click **Awaiting Verification**.
  - Verify status becomes `AWAITING_VERIFICATION` (not `CLOSED`).
- [ ] **Step 6 — Hosteller reopens ticket (failure path)** (`student@hostelloop.demo` on `/hosteller`)
  - Open ticket -> click **Verify / Reopen**.
  - Enter reopen reason *"Pressure is still dropping after 5 minutes"* and click **Not Fixed — Reopen Ticket**.
  - Verify status becomes `REOPENED`, `REOPENED` appears in activity, and Warden/Maintainer see the orange **Reopen Reason** box.
  - Have Maintainer re-submit **Awaiting Verification** with updated remarks.
- [ ] **Step 7 — Hosteller verifies & closes** (`student@hostelloop.demo` on `/hosteller`)
  - Click **Confirm Fixed & Close Ticket** (optional confirmation note).
  - Verify status becomes `CLOSED`, `closed_at` is set, and `Active Limit` drops by 1.

---

## 3. Edge-Case & Guardrail Tests

- [ ] **Live Duplicate Detection + "+1 Affected" Merge**
  - As Riya (`student2@hostelloop.demo`), open **New Complaint**, select `Plumbing` / `Block A` / `Floor 3`.
  - Confirm open ticket `HST-1001` appears inline with **I have this issue too**.
  - Click it once -> count increments (`+1`). Tap again (or call `POST /api/complaints/[id]/support`) -> idempotent (`already_supported: true`, no double count).
- [ ] **Optimistic Concurrency (`409 Conflict` Reload Prompt)**
  - Open the same ticket in two browser tabs (e.g., Warden tab and Maintainer tab, or two Warden tabs) at version `vN`.
  - Update status in Tab A (`vN` → `vN+1`).
  - Submit an action in Tab B using stale `vN` -> UI displays amber **Conflict detected** banner with **Reload** button.
- [ ] **Spam Guard (Max 5 Active Complaints) & Warden Reject**
  - Ensure one Hosteller has 5 active complaints (`Active Limit: 5/5`).
  - Verify submit button disables cleanly in UI AND `POST /api/complaints` returns **`429 Too Many Requests`**.
  - As Warden, open a spam ticket, enter a reason (min 5 chars), click **Reject invalid / spam** -> status becomes `REJECTED` (visible under **Rejected** tab).
- [ ] **Maintainer Privacy & Blocked Close (`403 Forbidden`)**
  - Confirm `GET /api/complaints` and `GET /api/complaints/[id]` as `MAINTAINER` show `reporter_name: "Student (Anonymised)"`, `reporter_id: null`, `reporter_email: null`.
  - Send `PATCH` with `{ version, status: "CLOSED" }` as `MAINTAINER` -> returns **`403 Forbidden`**.
- [ ] **Warden Force-Close Override**
  - On a ticket NOT in `AWAITING_VERIFICATION`, confirm **Admin Override: Force Close** is disabled (and API returns `400`).
  - On an `AWAITING_VERIFICATION` ticket, enter mandatory reason (min 5 chars) and click **Admin Override: Force Close** -> status becomes `CLOSED`, override reason card displays, and `FORCE_CLOSED` logs in activity.
- [ ] **Public Share Tracker Privacy (`/track/[ticketCode]`)**
  - Click **Share** on a non-sensitive ticket in `/hosteller` or `/warden/complaints/[id]`.
  - Open `/track/HST-1001` (or lowercase `/track/hst-1001`) in an **incognito window**.
  - Verify **only** `ticket_code`, `title`, `category`, `block`, `floor`, `priority`, `status`, `affected_count`, timestamps, and scrubbed `milestones` appear (no reporter name/email, `room_number`, `description`, staff name, or comments).
  - Submit a complaint with **Mark as sensitive/private** checked -> confirm it does NOT appear in duplicate check, Open Floor Issues, and returns **`404`** on `/api/track/[ticketCode]`.
- [ ] **Photo Upload Validation (`/api/upload`)**
  - Valid JPEG/PNG/WebP `<= 3 MB` succeeds (`201`).
  - Non-image file, spoofed `.jpg` with wrong magic bytes, or file `> 3 MB` returns **`400`**.
- [ ] **Mobile Responsiveness (390px viewport)**
  - Inspect `/login`, `/hosteller`, `/warden`, `/warden/complaints`, `/warden/assignments`, `/warden/analytics`, `/maintainer`, and `/track/HST-1001` at `390 × 844`.
  - Confirm zero unintended horizontal page overflow (tables swap to stacked cards; steppers, tabs, and 14-day analytics chart scroll inside their own containers).

---

## 4. Live `curl` / DevTools Commands for Round 2

```bash
BASE_URL="http://localhost:3000"
# Seeded ticket HST-1003 is assigned to Ramesh Kumar (Plumbing)
COMPLAINT_ID="33333333-3333-4333-8333-333333333303"

# 1. Sign in as Maintainer
curl -s -c /tmp/hl_cookies.txt -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"plumber@hostelloop.demo"}'

# 2. Verify reporter anonymisation
curl -s -b /tmp/hl_cookies.txt "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  | grep -o '"reporter_name":"[^"]*"'
# Expected: "reporter_name":"Student (Anonymised)"

# 3. Verify Maintainer blocked from closing (403 Forbidden)
curl -i -b /tmp/hl_cookies.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":3,"status":"CLOSED"}'
# Expected: HTTP/1.1 403 Forbidden

# 4. Verify stale version returns 409 Conflict
curl -i -b /tmp/hl_cookies.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":1,"status":"IN_PROGRESS","remarks":"Stale tab"}'
# Expected: HTTP/1.1 409 Conflict

# 5. Verify public tracker returns safe fields only (no cookie)
curl -i "$BASE_URL/api/track/hst-1001"
```

### Browser DevTools Alternative (while signed in on `/maintainer`)
```js
// Expect 403 Forbidden
await fetch("/api/complaints/33333333-3333-4333-8333-333333333303", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ version: 3, status: "CLOSED" }),
}).then(async (r) => ({ status: r.status, body: await r.json() }));

// Expect 409 Conflict
await fetch("/api/complaints/33333333-3333-4333-8333-333333333303", {
  method: "PATCH",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ version: 1, status: "IN_PROGRESS", remarks: "Stale update" }),
}).then(async (r) => ({ status: r.status, body: await r.json() }));
```
