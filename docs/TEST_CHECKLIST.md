# HostelLoop — Verification & Test Checklist

Use this checklist before demos and deployments to verify hybrid authentication, end-to-end workflows, edge cases, mobile layouts (390px), and server-side RBAC/concurrency guarantees.

> Replace `BASE_URL` with `http://localhost:3000` (local) or your deployed Vercel URL.

---

## 1. Seeded Demo Accounts (One-Click Demo Mode)

| Role | Name | Email | Details |
| :--- | :--- | :--- | :--- |
| Hosteller | Aarav Sharma | `student@hostelloop.demo` | Block A • Floor 3 • Room A-304 |
| Hosteller | Riya Nair | `student2@hostelloop.demo` | Block A • Floor 3 • Room A-308 |
| Warden | Dr. Suresh Rao | `warden@hostelloop.demo` | Admin Block • Room W-101 |
| Maintainer | Ramesh Kumar | `plumber@hostelloop.demo` | Plumbing Department |
| Maintainer | Kiran Verma | `electrician@hostelloop.demo` | Electrical Department |

*Staff accounts (`WARDEN`, `MAINTAINER`) are provisioned directly in the database rather than through self-signup.*

---

## 2. Hybrid Authentication Tests

- [ ] **Hosteller Self-Signup (`/login` → Create Student Account)**
  - Register a fresh non-demo email (e.g., `test.student@example.edu`) with password `>= 8` chars, block, floor, and room.
  - Confirm redirect to `/hosteller` and DB `role = 'HOSTELLER'` (even if a crafted API request sends `role: "WARDEN"`).
  - Attempt registering the same email again → returns **`409 Conflict`**.
  - Attempt registering `fake@hostelloop.demo` → returns **`400`**.
- [ ] **Email/Password Sign In**
  - Sign out, then sign back in using the newly created email + password → lands on `/hosteller`.
  - Test wrong password, nonexistent email, AND `student@hostelloop.demo` submitted without `demo: true` (with wrong or blank password) → all return **`401`** with exact generic error `"Invalid email or password"`.
- [ ] **One-Click Demo Login & Kill-Switch**
  - Click each of the 5 demo cards → routes to `/hosteller`, `/warden`, or `/maintainer` based on DB role.
  - Call `POST /api/auth/login` with `{ email: "test.student@example.edu", demo: true }` → rejected with **`403`**.
  - With `DISABLE_DEMO_LOGIN=true` (and `NEXT_PUBLIC_DISABLE_DEMO_LOGIN=true`), demo cards hide on `/login` and API demo login returns **`403`**.

---

## 3. Seven-Step End-to-End Water Supply Demo Walkthrough

Covers all three portals (`/hosteller` → `/warden` → `/maintainer` → `/hosteller`) including the **Reopen** failure path and final closure.

- [ ] **Step 1 — Hosteller submits complaint** (`student@hostelloop.demo` on `/hosteller`)
  - Click **Report an Issue**, select **Plumbing** icon, **Block A**, **Floor 3**, **Room A-304**.
  - Confirm live duplicate check surfaces open `HST-1001`.
  - Enter title & description (check live `500`-char counter), optionally upload a photo (`JPEG`/`PNG`/`WebP`, max 3 MB), and submit.
  - Verify unique `HST-XXXX` ticket code, `SUBMITTED` status, updated `X/5` active quota, and `CREATED` in Combined Timeline.
- [ ] **Step 2 — Warden acknowledges & triages** (`warden@hostelloop.demo` on `/warden/complaints`)
  - Open the ticket on `/warden/complaints/[id]`.
  - Select `HIGH` priority and click **Acknowledge & set priority**.
  - Verify status moves to `ACKNOWLEDGED` and button switches to **Update priority**.
- [ ] **Step 3 — Warden assigns Maintainer with due date** (`/warden/complaints/[id]`)
  - Select **Ramesh Kumar • Plumbing**, pick a future local date/time, add note, and click **Assign**.
  - Verify status becomes `ASSIGNED`, ticket appears on `/warden/assignments`, and due time does **not** shift after reload.
- [ ] **Step 4 — Maintainer starts work** (`plumber@hostelloop.demo` on `/maintainer`)
  - Open the ticket from Dashboard or **My Tasks** (`/maintainer/tasks/[id]`).
  - Confirm reporter shows strictly **`Student (Anonymised)`**.
  - Click **Start work** → choose **In Progress** (or **On Hold** with reason) → enter remark → **Save update**.
  - Verify status is `IN_PROGRESS` and update appears in history.
- [ ] **Step 5 — Maintainer completes repair (Awaiting Verification)** (`/maintainer/tasks/[id]/update`)
  - Choose **Mark Work Completed**, enter remarks (`>= 3` chars), optionally check checklist items and attach a repair photo (disabled automatically for private/sensitive tasks).
  - Click **Review and send** → **Send for verification**.
  - Confirm status is `AWAITING_VERIFICATION` (never `CLOSED`) and note explicitly states only the student can close it.
- [ ] **Step 6 — Hosteller reopens ticket (failure path)** (`student@hostelloop.demo` on `/hosteller`)
  - Open ticket → click **Verify / Reopen**.
  - Confirm **Reopen Issue** stays disabled until reason is `>= 5` chars.
  - Enter *"Pressure is still dropping after 5 minutes"* and click **Reopen Issue**.
  - Verify status becomes `REOPENED` and Maintainer sees the orange **What needs attention** card with the reopen reason.
  - Have Maintainer submit **Mark Work Completed** again.
- [ ] **Step 7 — Hosteller verifies & closes** (`student@hostelloop.demo` on `/hosteller`)
  - Click **Verify & Close** (optional confirmation note).
  - Verify status becomes `CLOSED`, `closed_at` is set, and active quota drops by 1.

---

## 4. Edge-Case & Guardrail Tests

- [ ] **Live Duplicate Check + `+1 affected` Merge:** As Riya (`student2@hostelloop.demo`), select `Plumbing / Block A / Floor 3` in **Report an Issue** → click **I have this issue too (+1 affected)** on `HST-1001`. Repeat click / API call is idempotent (`already_supported: true`).
- [ ] **Optimistic Concurrency (`409 Conflict`):** Open the same ticket in two tabs at version `vN`. Save in Tab A (`vN → vN+1`). Save in Tab B → Hosteller/Warden show amber **Conflict detected** + **Reload** banner; Maintainer keeps typed text and shows field-level change summary.
- [ ] **Spam Guard (5 Active Limit) & Warden Reject:** At `5/5` active complaints, Hosteller submit disables and `POST /api/complaints` returns **`429`**. Warden can reject spam with mandatory reason (`min 5 chars`) → moves to **Rejected** tab.
- [ ] **Maintainer Blocked from Closing (`403`) & Anonymisation:** Confirm `GET /api/complaints` and `GET /api/complaints/[id]` as `MAINTAINER` show `reporter_name: "Student (Anonymised)"`, `reporter_id: null`, `reporter_email: null`, and sending `{ version, status: "CLOSED" }` returns **`403`**.
- [ ] **Warden Force-Close Override:** Disabled unless status is `AWAITING_VERIFICATION` and reason `>= 5` chars. On valid override, sets `CLOSED`, saves `force_close_reason`, and logs `FORCE_CLOSED`.
- [ ] **Public Share Tracker Privacy (`/track/[ticketCode]`):** Open **Copy Status Link** in an incognito window. Confirm only `ticket_code`, `title`, `category`, `block`, `floor`, `priority`, `status`, `affected_count`, timestamps, and scrubbed milestones appear (no reporter info, `room_number`, `description`, staff name, or comments). Mark a ticket sensitive/private → returns **`404`** on `/api/track/[ticketCode]`.
- [ ] **Upload Validation (`/api/upload`):** Valid JPEG/PNG/WebP `<= 3 MB` succeeds (`201`); wrong MIME, spoofed magic bytes, or `> 3 MB` returns **`400`**.
- [ ] **Mobile Responsiveness (390px):** Check `/login`, `/hosteller/*`, `/warden/*`, `/maintainer/*`, and `/track/HST-1001` at `390 × 844` for zero unintended page-level horizontal overflow.

---

## 5. Live `curl` Snippets (RBAC, Auth & Concurrency)

```bash
BASE_URL="http://localhost:3000"
COMPLAINT_ID="33333333-3333-4333-8333-333333333303" # HST-1003 (Ramesh Kumar)

# 1. Generic 401 on wrong/missing password for demo or unknown account
curl -i -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"student@hostelloop.demo"}'
# Expected: 401 {"error":"Invalid email or password"}

# 2. Demo login as Maintainer
curl -s -c /tmp/hl_m.txt -X POST "$BASE_URL/api/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"plumber@hostelloop.demo","demo":true}'

# 3. Verify anonymised reporter
curl -s -b /tmp/hl_m.txt "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  | grep -o '"reporter_name":"[^"]*"'
# Expected: "reporter_name":"Student (Anonymised)"

# 4. Maintainer blocked from closing (403)
curl -i -b /tmp/hl_m.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":3,"status":"CLOSED"}'
# Expected: HTTP/1.1 403 Forbidden

# 5. Stale version optimistic lock (409)
curl -i -b /tmp/hl_m.txt -X PATCH "$BASE_URL/api/complaints/$COMPLAINT_ID" \
  -H "Content-Type: application/json" \
  -d '{"version":1,"status":"IN_PROGRESS","remarks":"Stale tab"}'
# Expected: HTTP/1.1 409 Conflict

# 6. Public WhatsApp tracker (no cookie, safe fields only)
curl -i "$BASE_URL/api/track/hst-1001"
```
