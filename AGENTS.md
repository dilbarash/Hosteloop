# HostelLoop — Antigravity Build Rules

## Core Rules
- Stack: Next.js 16 (App Router, TypeScript), Tailwind CSS, Supabase (PostgreSQL + Storage), lucide-react.
- Follow Next.js 16 App Router conventions: `await cookies()`, `await headers()`, and `await params` in dynamic pages/route handlers. Keep auth/DB routes dynamic (do not statically cache user-specific data).
- Before editing code for any phase, list the exact files/folders you will create or update, wait for approval only if architectural ambiguity exists, then build the complete phase cleanly.
- Run `npm run build` at the end of every phase and fix any TypeScript or build errors before stopping.
- **Git rule (strict):** NEVER run `git add`, `git commit`, `git push`, `git reset`, or add `Co-Authored-By` trailers. Stop after `npm run build` passes so I can review and commit under my own name.
- Do NOT add unnecessary packages, AI chatbots, or unrequested mock auth layers.
- Do NOT use real student emails, phone numbers, or personal data anywhere; use fictional demo data only.

## Frozen Architecture & Design Tokens
- Palette: Primary Navy `#142B50`, Secondary Blue `#1D4E89`, Background `#F1F4F8`, Cards `#FFFFFF`, Soft Blue `#E8EEF8`. Font: Inter / system sans-serif.
- Folder layout: `src/types/`, `src/lib/`, `src/app/api/`, `src/app/login/`, `src/app/hosteller/`, `src/app/warden/`, `src/app/maintainer/`, `src/components/shared/`, `src/components/hosteller/`, `src/components/warden/`, `src/components/maintainer/`, `supabase/`.
- Roles: `HOSTELLER`, `WARDEN`, `MAINTAINER`.
- Complaint statuses: `SUBMITTED`, `ACKNOWLEDGED`, `ASSIGNED`, `IN_PROGRESS`, `AWAITING_VERIFICATION`, `CLOSED`, `REOPENED`, `REJECTED`.
- Priorities: `LOW`, `MEDIUM`, `HIGH`.

## Non-Negotiable Backend Rules
1. Enforce RBAC on the backend using the HTTP-only demo session cookie + DB lookup on `users`. Never trust role sent from the client body.
2. Maintainers can ONLY move assigned tickets to `IN_PROGRESS` or `AWAITING_VERIFICATION` (with required remarks). Maintainers CANNOT set status to `CLOSED`.
3. Only the reporting `HOSTELLER` can transition `AWAITING_VERIFICATION` -> `CLOSED` or `REOPENED` (with reason).
4. `WARDEN` can acknowledge, set priority, assign/reassign (creates `assignments` row + `due_at`), escalate, reject spam (`REJECTED` with reason), or perform explicit admin override (`FORCE_CLOSE` on `AWAITING_VERIFICATION` with mandatory reason).
5. Return `"Student (Anonymised)"` as reporter name on all `MAINTAINER` API responses.
6. Optimistic concurrency: check `version` on `PATCH /api/complaints/[id]` (`WHERE id = $1 AND version = $2`), returning `409 Conflict` if stale.
7. Duplicate prevention: `GET /api/complaints?checkDuplicate=true&category=...&block=...&floor=...` returns matching open complaints; `POST /api/complaints/[id]/support` records `"I have this issue too"` in `complaint_supporters` and increments `affected_count`.
8. Spam guard: limit each `HOSTELLER` to at most 5 active open complaints (`SUBMITTED`, `ACKNOWLEDGED`, `ASSIGNED`, `IN_PROGRESS`, `AWAITING_VERIFICATION`, `REOPENED`).
9. Every status change, assignment, escalation, rejection, or override must append a row to `complaint_activity`.
10. Scope note: sensitive safety/security emergencies do not appear in public feeds; add a clear UI notice that HostelLoop does not replace official emergency channels.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
