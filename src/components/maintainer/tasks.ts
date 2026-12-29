import type {
  ComplaintCategory,
  ComplaintDetailView,
  ComplaintStatus,
  ComplaintView,
  PublicUser,
} from "@/types/hostelloop";
import { jsonInit, request } from "./api";
import { formatDate, formatTime } from "./ui";

export const REMARKS_LIMIT = 500;
export const HOLD_PREFIX = "On hold: ";
export const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export type WorkChoice = "progress" | "complete" | "hold";

/** The API only returns tasks assigned to the signed-in maintainer. */
export async function listTasks(userId: string, signal?: AbortSignal): Promise<ComplaintView[]> {
  const data = await request<{ complaints: ComplaintView[] }>("/api/complaints", { signal });
  return data.complaints.filter((task) => task.current_assignee_id === userId);
}

/** `remarks` is the exact note to store, including any "On hold: " prefix. */
export async function updateTask(
  id: string,
  body: { version: number; choice: WorkChoice; remarks: string; photoUrl: string | null }
): Promise<ComplaintDetailView> {
  const data = await request<{ complaint: ComplaintDetailView }>(
    `/api/complaints/${id}`,
    jsonInit("PATCH", {
      version: body.version,
      action: body.choice === "complete" ? "MARK_AWAITING_VERIFICATION" : "START_WORK",
      remarks: body.remarks,
      photo_url: body.photoUrl,
    })
  );
  return data.complaint;
}

export function teamName(user: PublicUser): string {
  return user.department ? `${user.department} Team` : "Maintenance Team";
}

/** Blocks with open work. The API has no fixed block list per maintainer. */
export function assignedBlocks(user: PublicUser, tasks: ComplaintView[]): string {
  const blocks = new Set(tasks.filter(isWorkable).map((t) => t.block));
  if (user.block) blocks.add(user.block);
  if (blocks.size === 0) return "no blocks right now";
  return `${blocks.size === 1 ? "Block" : "Blocks"} ${[...blocks].sort().join(", ")}`;
}

const WORKABLE: readonly ComplaintStatus[] = ["ASSIGNED", "IN_PROGRESS", "REOPENED"];

/** Tasks the maintainer can still act on. */
export function isWorkable(t: Pick<ComplaintView, "status">): boolean {
  return WORKABLE.includes(t.status);
}

export function isNotStarted(t: Pick<ComplaintView, "status">): boolean {
  return t.status === "ASSIGNED" || t.status === "REOPENED";
}

export function isFinished(t: Pick<ComplaintView, "status">): boolean {
  return t.status === "AWAITING_VERIFICATION" || t.status === "CLOSED";
}

/** Still true after work restarts, because the API keeps the student's reason. */
export function wasSentBack(t: ComplaintView): boolean {
  return isWorkable(t) && Boolean(t.reopen_reason);
}

export function dueTime(t: Pick<ComplaintView, "due_at">): number | null {
  const time = t.due_at ? Date.parse(t.due_at) : NaN;
  return Number.isNaN(time) ? null : time;
}

export function isLate(t: ComplaintView, now: number): boolean {
  const due = dueTime(t);
  return isWorkable(t) && due !== null && due < now;
}

function sameDay(a: number, b: number): boolean {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function isDueToday(t: ComplaintView, now: number): boolean {
  const due = dueTime(t);
  return isWorkable(t) && due !== null && due >= now && sameDay(due, now);
}

/** "25 minutes", "2 hours" or "3 days". */
export function formatGap(ms: number): string {
  const [value, unit] =
    ms < HOUR_MS
      ? [Math.max(1, Math.round(ms / 60_000)), "minute"]
      : ms < 2 * DAY_MS
        ? [Math.round(ms / HOUR_MS), "hour"]
        : [Math.round(ms / DAY_MS), "day"];
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

export function dueText(t: ComplaintView, now: number): string {
  const due = dueTime(t);
  if (due === null) return "No due date";
  if (due < now) return `Overdue by ${formatGap(now - due)}`;
  if (sameDay(due, now)) return `Due today, ${formatTime(due)}`;
  if (sameDay(due, now + DAY_MS)) return `Due tomorrow, ${formatTime(due)}`;
  return `Due ${formatDate(due)}`;
}

export function floorName(floor: number): string {
  if (floor === 0) return "Ground floor";
  return floor < 0 ? `Basement ${-floor}` : `Floor ${floor}`;
}

export function placeOf(t: Pick<ComplaintView, "block" | "floor" | "room_number">): string {
  return [`Block ${t.block}`, floorName(t.floor).toLowerCase(), t.room_number]
    .filter(Boolean)
    .join(", ");
}

/* ---------- Facts that only a task's detail record can answer ---------- */

export interface TaskFacts {
  version: number;
  /** When the latest repair was sent to the student. */
  completedAt: string | null;
  hold: string | null;
  /** How many times the work was sent for verification. */
  attempts: number;
  hasRepairPhoto: boolean;
  /** First assignment to this maintainer, and their first completion after it. */
  assignedAt: string | null;
  firstCompletedAt: string | null;
}

export function factsOf(task: ComplaintDetailView, userId: string): TaskFacts {
  const sent = attemptsOf(task);
  const assigned = task.assignments
    .filter((a) => a.maintainer_id === userId)
    .map((a) => a.created_at)
    .sort((a, b) => Date.parse(a) - Date.parse(b));
  return {
    version: task.version,
    completedAt:
      sent.at(-1)?.created_at ??
      task.activity.findLast(
        (a) => a.action === "STATUS_CHANGED" && a.to_status === "AWAITING_VERIFICATION"
      )?.created_at ??
      null,
    hold: holdReason(task),
    attempts: sent.length,
    hasRepairPhoto: Boolean(sent.at(-1)?.photo_url),
    assignedAt: assigned[0] ?? null,
    firstCompletedAt: sent.find((u) => u.author_id === userId)?.created_at ?? null,
  };
}

/** Every time the work was sent for verification, oldest first. */
export function attemptsOf(task: ComplaintDetailView) {
  return task.task_updates
    .filter((u) => u.status_after === "AWAITING_VERIFICATION")
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
}

/** The reason work is paused, or null. A later normal update clears it. */
export function holdReason(t: ComplaintDetailView): string | null {
  if (t.status !== "IN_PROGRESS") return null;
  // The API returns the newest update first.
  const latest = t.task_updates[0];
  return latest?.remarks.startsWith(HOLD_PREFIX) ? latest.remarks.slice(HOLD_PREFIX.length) : null;
}

export type FactsById = Readonly<Record<string, TaskFacts>>;

/** Facts are only trusted for the version they were read from. */
export function currentFacts(t: ComplaintView, facts: FactsById): TaskFacts | null {
  const found = facts[t.id];
  return found && found.version === t.version ? found : null;
}

/**
 * When the repair was sent to the student. If the history isn't available, fall
 * back to the closing or last-changed time, which can be later than the repair.
 */
export function completion(t: ComplaintView, facts: FactsById): { at: string; exact: boolean } {
  const known = currentFacts(t, facts)?.completedAt;
  return known ? { at: known, exact: true } : { at: t.closed_at ?? t.updated_at, exact: false };
}

export function finishedWithin(
  t: ComplaintView,
  facts: FactsById,
  days: number,
  now: number
): boolean {
  const age = now - Date.parse(completion(t, facts).at);
  // `now` updates every 30 seconds, so a repair sent just now can look slightly ahead.
  return isFinished(t) && currentFacts(t, facts) !== null && age <= days * DAY_MS && age > -HOUR_MS;
}

/** Finished tasks that might belong in the period, but whose repair date hasn't loaded. */
export function uncheckedWithin(
  tasks: ComplaintView[],
  facts: FactsById,
  days: number,
  now: number
): number {
  return tasks.filter(
    (t) =>
      isFinished(t) &&
      !currentFacts(t, facts) &&
      now - Date.parse(completion(t, facts).at) <= days * DAY_MS
  ).length;
}

/* ---------- Suggested order ---------- */

const PRIORITY_POINTS = { HIGH: 25, MEDIUM: 10, LOW: 0 } as const;
export const PRIORITY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 } as const;

function points(t: ComplaintView, now: number, hold: boolean): number {
  const due = dueTime(t);
  const waitingDays = Math.max(0, Math.floor((now - Date.parse(t.created_at)) / DAY_MS)) || 0;
  return (
    (t.is_escalated ? 40 : 0) +
    (isLate(t, now) ? 35 : 0) +
    PRIORITY_POINTS[t.priority] +
    (t.status === "REOPENED" ? 20 : 0) +
    (due !== null && due >= now && due - now < DAY_MS ? 15 : 0) +
    (t.status === "IN_PROGRESS" ? 10 : 0) +
    Math.min(t.affected_count, 10) +
    Math.min(waitingDays, 10) -
    // Paused work can't move yet, so it always comes after work that can.
    (hold ? 500 : 0) -
    (isWorkable(t) ? 0 : 1000)
  );
}

export function byDeadline(a: ComplaintView, b: ComplaintView): number {
  return (dueTime(a) ?? Infinity) - (dueTime(b) ?? Infinity) || 0;
}

export function byAge(a: ComplaintView, b: ComplaintView): number {
  return Date.parse(a.created_at) - Date.parse(b.created_at) || a.id.localeCompare(b.id);
}

export function recommend(tasks: ComplaintView[], facts: FactsById, now: number): ComplaintView[] {
  const score = new Map(
    tasks.map((t) => [t.id, points(t, now, Boolean(currentFacts(t, facts)?.hold))])
  );
  return tasks.toSorted(
    (a, b) =>
      (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0) || byDeadline(a, b) || byAge(a, b)
  );
}

/** One plain sentence on why a task ranks where it does. */
export function whyNow(t: ComplaintView, now: number): string {
  const due = dueTime(t);
  const reasons = [
    t.is_escalated && "escalated by the warden",
    isLate(t, now) && dueText(t, now).toLowerCase(),
    t.status === "REOPENED" && "sent back after the last repair",
    t.priority === "HIGH" && "high priority",
    due !== null && due >= now && due - now < DAY_MS && dueText(t, now).toLowerCase(),
    t.affected_count > 1 && `affects ${t.affected_count} students`,
    t.status === "IN_PROGRESS" && "already started",
    `waiting for ${formatGap(Math.max(0, now - Date.parse(t.created_at)))}`,
  ].filter((reason): reason is string => Boolean(reason));
  const line = reasons.slice(0, 2).join(" and ");
  return `${line[0].toUpperCase()}${line.slice(1)}.`;
}

/** The follow-up day written into a hold note, if there is one. */
export function followUpTime(hold: string): number | null {
  const day = hold.match(/Follow-up planned: (.+)\.$/)?.[1];
  const time = day ? Date.parse(day) : NaN;
  return Number.isNaN(time) ? null : time;
}

export interface PlanGroup {
  key: string;
  title: string;
  tasks: ComplaintView[];
}

/** Splits open work into groups. Each task appears once, in the first that fits. */
export function workPlan(ranked: ComplaintView[], now: number): PlanGroup[] {
  const groups: PlanGroup[] = [
    { key: "attention", title: "Needs attention", tasks: [] },
    { key: "progress", title: "Work in progress", tasks: [] },
    { key: "today", title: "Due today", tasks: [] },
    { key: "other", title: "Other assigned work", tasks: [] },
  ];
  for (const t of ranked) {
    const urgent =
      t.is_escalated ||
      isLate(t, now) ||
      t.status === "REOPENED" ||
      (t.status === "ASSIGNED" && t.priority === "HIGH");
    const index = urgent ? 0 : t.status === "IN_PROGRESS" ? 1 : isDueToday(t, now) ? 2 : 3;
    groups[index].tasks.push(t);
  }
  return groups.filter((g) => g.tasks.length > 0);
}

export interface FloorGroup {
  floor: number;
  tasks: ComplaintView[];
}

export interface BlockGroup {
  block: string;
  tasks: ComplaintView[];
  late: number;
  high: number;
  floors: FloorGroup[];
}

function groupBy<K>(tasks: ComplaintView[], keyOf: (t: ComplaintView) => K) {
  const groups = new Map<K, ComplaintView[]>();
  for (const t of tasks) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t]);
  return [...groups];
}

/** Groups tasks by block, then floor from the top down. Keeps the given order. */
export function byLocation(tasks: ComplaintView[], now: number): BlockGroup[] {
  return groupBy(tasks, (t) => t.block)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([block, inBlock]) => ({
      block,
      tasks: inBlock,
      late: inBlock.filter((t) => isLate(t, now)).length,
      high: inBlock.filter((t) => t.priority === "HIGH").length,
      floors: groupBy(inBlock, (t) => t.floor)
        .sort(([a], [b]) => b - a)
        .map(([floor, onFloor]) => ({ floor, tasks: onFloor })),
    }));
}

export function matchesSearch(t: ComplaintView, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [
    t.title,
    t.ticket_code,
    t.room_number,
    t.category satisfies ComplaintCategory,
    `block ${t.block}`,
    floorName(t.floor),
  ].some((text) => text.toLowerCase().includes(q));
}

/** Plain-language differences between the version someone read and the latest. */
export function changesBetween(
  before: ComplaintDetailView,
  after: ComplaintDetailView,
  statusLabel: (status: ComplaintStatus) => string
): string[] {
  const noteOf = (t: ComplaintDetailView) => t.assignments.find((a) => a.is_active)?.notes;
  const seen = new Set(before.task_updates.map((u) => u.id));
  const update = after.task_updates.find((u) => !seen.has(u.id));
  return [
    before.status !== after.status &&
      `Status is now ${statusLabel(after.status)} (was ${statusLabel(before.status)}).`,
    before.priority !== after.priority &&
      `Priority is now ${after.priority.toLowerCase()} (was ${before.priority.toLowerCase()}).`,
    before.due_at !== after.due_at &&
      (after.due_at ? `Due date is now ${formatDate(after.due_at)}.` : "The due date was removed."),
    !before.is_escalated && after.is_escalated && "The warden escalated this task.",
    noteOf(after) && noteOf(before) !== noteOf(after) && `New warden note: ${noteOf(after)}`,
    update && `New work update: ${update.remarks}`,
  ].filter((line): line is string => Boolean(line));
}
