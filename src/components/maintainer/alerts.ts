import type { AnnouncementView, ComplaintPriority, ComplaintStatus, ComplaintView } from "@/types/hostelloop";
import { readPreferences, wantsAlert, type AlertChoice } from "./preferences";
import { dueText, isDueToday, isLate, isWorkable, PRIORITY_RANK } from "./tasks";
import { formatDate } from "./ui";

/** Uses ticket codes only, so nothing private shows in the alert list. */
export interface Alert {
  id: string;
  text: string;
  taskId: string | null;
  at: number;
  read: boolean;
}

interface Snapshot {
  status: ComplaintStatus;
  priority: ComplaintPriority;
  due: string | null;
  escalated: boolean;
  late: boolean;
  today: boolean;
}

interface Memory {
  tasks: Record<string, Snapshot> | null;
  notices: string[] | null;
  alerts: Alert[];
}

const MAX_ALERTS = 30;
const PREFIX = "hostelloop-maintainer-alerts:";
export const alertKey = (userId: string) => `${PREFIX}${userId}`;

function read(userId: string): Memory {
  try {
    const saved = JSON.parse(localStorage.getItem(alertKey(userId)) ?? "null") as Memory | null;
    if (saved && Array.isArray(saved.alerts)) return saved;
  } catch {
    // Start again below.
  }
  return { tasks: null, notices: null, alerts: [] };
}

function write(userId: string, memory: Memory): Alert[] {
  try {
    localStorage.setItem(alertKey(userId), JSON.stringify(memory));
  } catch {
    // Without storage, alerts last until the page closes.
  }
  return memory.alerts;
}

function snapshot(t: ComplaintView, now: number): Snapshot {
  return {
    status: t.status,
    priority: t.priority,
    due: t.due_at,
    escalated: t.is_escalated,
    late: isLate(t, now),
    today: isDueToday(t, now),
  };
}

function add(userId: string, memory: Memory, found: (Alert & { kind: AlertChoice })[]) {
  const preferences = readPreferences(userId);
  const known = new Set(memory.alerts.map((a) => a.id));
  const fresh = found
    .filter((a) => wantsAlert(preferences, a.kind) && !known.has(a.id))
    .map(({ id, text, taskId, at, read: seen }) => ({ id, text, taskId, at, read: seen }));
  memory.alerts = [...fresh, ...memory.alerts].slice(0, MAX_ALERTS);
}

export function readAlerts(userId: string): Alert[] {
  return read(userId).alerts;
}

/** Compares the new list with the last one seen. The first list creates no alerts. */
export function alertsFromTasks(userId: string, tasks: ComplaintView[], now: number): Alert[] {
  const memory = read(userId);
  const before = memory.tasks;
  if (before) {
    const found = tasks.filter(isWorkable).flatMap((t) => {
      const old = before[t.id];
      const code = t.ticket_code;
      const make = (kind: AlertChoice, name: string, text: string) => ({
        id: `${t.id}:${name}:${t.version}`,
        kind,
        text: `${code} ${text}`,
        taskId: t.id,
        at: now,
        read: false,
      });
      if (!old) return [make("assigned", "assigned", "was assigned to you.")];
      return [
        t.status === "REOPENED" && old.status !== "REOPENED"
          ? make("reopened", "reopened", "was sent back by the student.")
          : null,
        t.is_escalated && !old.escalated
          ? make("changes", "escalated", "was escalated by the warden.")
          : null,
        PRIORITY_RANK[t.priority] < PRIORITY_RANK[old.priority]
          ? make("changes", "priority", `is now ${t.priority.toLowerCase()} priority.`)
          : null,
        t.due_at !== old.due
          ? make("changes", "due", t.due_at ? `is now due ${formatDate(t.due_at)}.` : "no longer has a due date.")
          : null,
        isLate(t, now) && !old.late ? make("due", "late", "is overdue.") : null,
        isDueToday(t, now) && !old.today
          ? make("due", "today", `is ${dueText(t, now).toLowerCase()}.`)
          : null,
      ].filter((a) => a !== null);
    });
    add(userId, memory, found);
  }
  memory.tasks = Object.fromEntries(tasks.map((t) => [t.id, snapshot(t, now)]));
  return write(userId, memory);
}

/** Records a task the maintainer just changed, so it doesn't alert them. */
export function rememberTask(userId: string, t: ComplaintView, now: number) {
  const memory = read(userId);
  if (!memory.tasks) return;
  memory.tasks[t.id] = snapshot(t, now);
  write(userId, memory);
}

export function alertsFromNotices(
  userId: string,
  notices: AnnouncementView[],
  now: number
): Alert[] {
  const memory = read(userId);
  const seen = memory.notices;
  if (seen) {
    const found = notices
      .filter((n) => !seen.includes(n.id))
      .map((n) => ({
        id: `notice:${n.id}`,
        kind: "notices" as const,
        text: `New notice: ${n.title}`,
        taskId: null,
        at: now,
        read: false,
      }));
    add(userId, memory, found);
  }
  memory.notices = notices.map((n) => n.id);
  return write(userId, memory);
}

export function editAlerts(userId: string, change: (alerts: Alert[]) => Alert[]): Alert[] {
  const memory = read(userId);
  memory.alerts = change(memory.alerts);
  return write(userId, memory);
}

/** Another maintainer used this device before, so remove what was kept for them. */
export function forgetOtherAlerts(userId: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX) && key !== alertKey(userId)) localStorage.removeItem(key);
    }
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

export function forgetAlerts(userId: string) {
  try {
    localStorage.removeItem(alertKey(userId));
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
