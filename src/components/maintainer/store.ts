import { useCallback, useState, useSyncExternalStore } from "react";
import type {
  ActivityView,
  AnnouncementView,
  ComplaintDetailView,
  ComplaintView,
} from "@/types/hostelloop";
import {
  alertKey,
  alertsFromNotices,
  alertsFromTasks,
  editAlerts,
  forgetAlerts,
  forgetOtherAlerts,
  readAlerts,
  rememberTask,
  type Alert,
} from "./alerts";
import { errorText, getComplaint, listNotices, lostAccess, SIGNED_OUT_EVENT } from "./api";
import { clearDrafts } from "./drafts";
import { DAY_MS, factsOf, isFinished, listTasks, type FactsById } from "./tasks";
import { REFRESH_MS } from "./ui";
import { usePolling } from "./usePolling";

const NOTICE_REFRESH_MS = 5 * 60_000;
const TICK_MS = 30_000;
/** Detail lookups per refresh, and how many run at once. */
const LOOKUPS = 30;
const PARALLEL = 3;

export interface PortalState {
  tasks: ComplaintView[] | null;
  facts: FactsById;
  /** True while completion dates are still being looked up. */
  checking: boolean;
  details: Readonly<Record<string, ComplaintDetailView>>;
  /** Tasks that were open here and have since been given to someone else. */
  removed: readonly string[];
  notices: AnnouncementView[] | null;
  noticesFailed: boolean;
  alerts: Alert[];
  now: number;
  syncedAt: number | null;
  refreshing: boolean;
  error: string | null;
  reconnected: boolean;
}

const EMPTY: PortalState = {
  tasks: null,
  facts: {},
  checking: false,
  details: {},
  removed: [],
  notices: null,
  noticesFailed: false,
  alerts: [],
  now: 0,
  syncedAt: null,
  refreshing: false,
  error: null,
  reconnected: false,
};

/**
 * One copy of the maintainer's tasks shared by every screen, so there is one
 * timer and one list request however many components are showing.
 */
class PortalStore {
  private state = EMPTY;
  private listeners = new Set<() => void>();
  private stopWatching: (() => void) | null = null;
  private listRequest: AbortController | null = null;
  private lookups: AbortController | null = null;
  private noticesAt = 0;
  private detailRun = 0;
  private detailSeen = new Map<string, number>();
  private sent = new Map<string, ActivityView[]>();
  private acceptedAt = new Map<string, number>();
  /** Goes up when the session ends, so answers requested before then are ignored. */
  private session = 0;
  signedOut = false;

  constructor(readonly userId: string) {}

  getState = () => this.state;

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stop();
    };
  };

  private set(change: Partial<PortalState>) {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }

  private start() {
    const refresh = () => {
      if (!document.hidden) void this.refresh();
    };
    const tick = () => {
      if (!document.hidden) this.set({ now: Date.now() });
    };
    const sync = (event: StorageEvent) => {
      if (event.key === alertKey(this.userId)) this.set({ alerts: readAlerts(this.userId) });
    };
    const poll = setInterval(refresh, REFRESH_MS);
    const clock = setInterval(tick, TICK_MS);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("storage", sync);
    window.addEventListener(SIGNED_OUT_EVENT, this.endSession);
    this.stopWatching = () => {
      clearInterval(poll);
      clearInterval(clock);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("storage", sync);
      window.removeEventListener(SIGNED_OUT_EVENT, this.endSession);
    };
    this.state = { ...this.state, now: Date.now(), alerts: readAlerts(this.userId) };
    // Runs after React finishes subscribing.
    queueMicrotask(refresh);
  }

  stop() {
    this.stopWatching?.();
    this.stopWatching = null;
    this.listRequest?.abort();
    this.listRequest = null;
    this.lookups?.abort();
    this.lookups = null;
    this.state = { ...this.state, refreshing: false, checking: false };
  }

  /** Drops everything loaded once the session has ended. Typed text stays in the form. */
  private endSession = () => {
    this.session++;
    this.signedOut = true;
    this.lookups?.abort();
    this.lookups = null;
    this.sent.clear();
    this.set({
      tasks: null,
      details: {},
      facts: {},
      removed: [],
      notices: null,
      syncedAt: null,
      checking: false,
      error: "You've been signed out. Sign in again to continue.",
    });
  };

  /** Drops what was kept about tasks that are no longer in this maintainer's list. */
  private prune(tasks: ComplaintView[], askedAt: number) {
    const mine = new Set(tasks.map((t) => t.id));
    const keep = (id: string) => mine.has(id) || (this.acceptedAt.get(id) ?? 0) >= askedAt;
    const gone = Object.keys(this.state.details).filter((id) => !keep(id));
    for (const id of [...this.sent.keys()]) if (!keep(id)) this.sent.delete(id);
    const only = <T,>(all: Readonly<Record<string, T>>) =>
      Object.fromEntries(Object.entries(all).filter(([id]) => keep(id)));
    return {
      details: only(this.state.details),
      facts: only(this.state.facts),
      removed: [...this.state.removed.filter((id) => !mine.has(id)), ...gone],
    };
  }

  /** Skips if a request is already running, unless `force` replaces it. */
  async refresh(force = false) {
    if (this.listRequest && !force) return;
    this.listRequest?.abort();
    const request = new AbortController();
    const session = this.session;
    const askedAt = Date.now();
    this.listRequest = request;
    this.set({ refreshing: true });
    void this.refreshNotices(request.signal, force);

    try {
      const incoming = await listTasks(this.userId, request.signal);
      if (request.signal.aborted || session !== this.session) return;
      this.signedOut = false;
      const known = new Map(this.state.tasks?.map((t) => [t.id, t]));
      const tasks = incoming.map((t) => {
        const mine = known.get(t.id);
        return mine && mine.version > t.version ? mine : t;
      });
      const now = Date.now();
      const wasFailing = this.state.error !== null && this.state.syncedAt !== null;
      this.set({
        ...this.prune(tasks, askedAt),
        tasks,
        now,
        syncedAt: now,
        error: null,
        reconnected: wasFailing,
        alerts: alertsFromTasks(this.userId, tasks, now),
      });
      if (wasFailing) setTimeout(() => this.set({ reconnected: false }), 5_000);
      void this.lookUp(tasks);
    } catch (err) {
      if (request.signal.aborted) return;
      this.set({
        error: errorText(err),
        reconnected: false,
        now: Date.now(),
        ...(lostAccess(err) ? { tasks: null, details: {}, facts: {}, syncedAt: null } : {}),
      });
    } finally {
      if (this.listRequest === request) {
        this.listRequest = null;
        this.set({ refreshing: false });
      }
    }
  }

  private async refreshNotices(signal: AbortSignal, force: boolean) {
    if (!force && Date.now() - this.noticesAt < NOTICE_REFRESH_MS) return;
    try {
      const notices = await listNotices(signal);
      if (signal.aborted || this.signedOut) return;
      this.noticesAt = Date.now();
      this.set({
        notices,
        noticesFailed: false,
        alerts: alertsFromNotices(this.userId, notices, this.noticesAt),
      });
    } catch {
      if (!signal.aborted) this.set({ noticesFailed: true });
    }
  }

  /**
   * The list has no repair date or hold reason, so read them from task details:
   * once per task version, a few at a time, most useful first.
   */
  private async lookUp(tasks: ComplaintView[]) {
    if (this.lookups) return;
    const now = Date.now();
    const rank = (t: ComplaintView) =>
      t.status === "IN_PROGRESS" ? 0 : now - Date.parse(t.updated_at) <= 7 * DAY_MS ? 1 : 2;
    const queue = tasks
      .filter((t) => t.status === "IN_PROGRESS" || isFinished(t))
      .filter((t) => (this.state.facts[t.id]?.version ?? 0) < t.version)
      .sort((a, b) => rank(a) - rank(b) || Date.parse(b.updated_at) - Date.parse(a.updated_at))
      .slice(0, LOOKUPS);
    if (queue.length === 0) return;

    const lookups = new AbortController();
    this.lookups = lookups;
    this.set({ checking: true });
    const work = async () => {
      for (let t = queue.shift(); t && !lookups.signal.aborted; t = queue.shift()) {
        try {
          const detail = await getComplaint(t.id, this.userId, lookups.signal);
          if (lookups.signal.aborted) return;
          this.set({ facts: { ...this.state.facts, [t.id]: factsOf(detail, this.userId) } });
        } catch {
          // The next refresh tries this one again. Others still load.
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
    if (this.lookups === lookups) {
      this.lookups = null;
      this.set({ checking: false });
    }
  }

  /** Loads one task. Older answers never replace newer ones. */
  async loadDetail(id: string, signal?: AbortSignal): Promise<ComplaintDetailView | null> {
    const run = ++this.detailRun;
    const session = this.session;
    try {
      const detail = await getComplaint(id, this.userId, signal);
      if (signal?.aborted || session !== this.session) return null;
      if (run >= (this.detailSeen.get(id) ?? 0)) {
        this.detailSeen.set(id, run);
        this.accept(detail);
      }
      return this.state.details[id] ?? detail;
    } catch (err) {
      if (!signal?.aborted && lostAccess(err)) this.forget(id);
      throw err;
    }
  }

  /** Stores a task just read or saved, and drops list answers requested earlier. */
  accept(detail: ComplaintDetailView, saved = false) {
    const known = this.state.details[detail.id];
    if (known && known.version > detail.version) return;
    if (saved) this.detailSeen.set(detail.id, ++this.detailRun);

    const have = new Set(detail.activity.map((a) => a.id));
    const missing = (this.sent.get(detail.id) ?? []).filter((a) => !have.has(a.id));
    const merged = {
      ...detail,
      activity: [...detail.activity, ...missing].sort(
        (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
      ),
    };
    this.acceptedAt.set(detail.id, Date.now());
    // Only the maintainer's own change is kept out of the alerts.
    if (saved) rememberTask(this.userId, detail, Date.now());
    this.set({
      now: Date.now(),
      details: { ...this.state.details, [detail.id]: merged },
      facts: { ...this.state.facts, [detail.id]: factsOf(detail, this.userId) },
      tasks:
        this.state.tasks?.map((t) =>
          t.id === detail.id && t.version <= detail.version ? merged : t
        ) ?? null,
    });
    if (saved) void this.refresh(true);
  }

  addMessage(id: string, message: ActivityView) {
    this.sent.set(id, [...(this.sent.get(id) ?? []), message]);
    const detail = this.state.details[id];
    if (detail) this.accept(detail);
  }

  private forget(id: string) {
    const details = { ...this.state.details };
    delete details[id];
    this.set({ details, tasks: this.state.tasks?.filter((t) => t.id !== id) ?? null });
  }

  editAlerts(change: (alerts: Alert[]) => Alert[]) {
    this.set({ alerts: editAlerts(this.userId, change) });
  }
}

let current: PortalStore | null = null;

function storeFor(userId: string): PortalStore {
  // The server handles many people at once, so it never keeps a store.
  if (typeof window === "undefined") return new PortalStore(userId);
  if (current?.userId !== userId) {
    current?.stop();
    clearDrafts(userId);
    forgetOtherAlerts(userId);
    current = new PortalStore(userId);
  }
  return current;
}

/**
 * The shared sidebar signs out without telling this portal. Landing on the login
 * page is the sign that it happened. If the session ran out instead, unsent text
 * is kept for the same maintainer.
 */
export function cleanUpAfterSignOut(userId: string) {
  if (window.location.pathname !== "/login" || !current) return;
  if (current.signedOut) {
    current.stop();
    current = null;
  } else {
    clearPortal(userId);
  }
  // Clears task data from memory, and the login page's leftover "signing in" state.
  window.location.reload();
}

/** Wipes everything this device kept for the signed-in maintainer. */
export function clearPortal(userId: string) {
  current?.stop();
  current = null;
  clearDrafts();
  forgetAlerts(userId);
}

const emptyState = () => EMPTY;

export function usePortal(userId: string) {
  const [store] = useState(() => storeFor(userId));
  return { store, ...useSyncExternalStore(store.subscribe, store.getState, emptyState) };
}

/** One task's full record. `poll` keeps it up to date while it's on screen. */
export function useTaskDetail(userId: string, id: string, poll = true) {
  const { store, details, removed, now } = usePortal(userId);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        await store.loadDetail(id, signal);
        if (!signal?.aborted) setError(null);
      } catch (err) {
        if (!signal?.aborted) setError(errorText(err));
      }
    },
    [store, id]
  );
  usePolling(load, true, poll ? REFRESH_MS : null);

  const task = details[id] ?? null;
  const reassigned = !task && removed.includes(id);
  return {
    store,
    task,
    now,
    error: reassigned ? "This task has been reassigned, so it's no longer yours to update." : error,
    reload: load,
  };
}
