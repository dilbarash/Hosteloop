import { useSyncExternalStore } from "react";

export const ALERT_CHOICES = [
  { key: "assigned", label: "New task assigned to me", initial: true },
  { key: "reopened", label: "A student sends work back", initial: true },
  { key: "due", label: "A task is due today or overdue", initial: true },
  { key: "changes", label: "The warden changes priority, due date or escalates", initial: true },
  { key: "notices", label: "New notices from the warden", initial: false },
] as const;

export type AlertChoice = (typeof ALERT_CHOICES)[number]["key"];

export const SORTS = [
  { key: "recommended", label: "Recommended" },
  { key: "deadline", label: "Earliest deadline" },
  { key: "priority", label: "Highest priority" },
  { key: "oldest", label: "Oldest report" },
  { key: "location", label: "Location" },
] as const;

export type SortKey = (typeof SORTS)[number]["key"];

export interface Preferences {
  alerts: Partial<Record<AlertChoice, boolean>>;
  sort: SortKey;
  locationFirst: boolean;
  compact: boolean;
  calm: boolean;
  drafts: boolean;
}

const DEFAULTS: Preferences = {
  alerts: {},
  sort: "recommended",
  locationFirst: false,
  compact: false,
  calm: false,
  drafts: true,
};

const CHANGE_EVENT = "maintainer:preferences";
const keyFor = (userId: string) => `hostelloop-maintainer-preferences:${userId}`;

function readRaw(userId: string): string {
  try {
    return localStorage.getItem(keyFor(userId)) ?? "";
  } catch {
    return "";
  }
}

function parse(raw: string): Preferences {
  try {
    const saved = JSON.parse(raw) as Partial<Preferences> | null;
    const sort = SORTS.some((s) => s.key === saved?.sort) ? saved?.sort : undefined;
    return { ...DEFAULTS, ...saved, sort: sort ?? DEFAULTS.sort, alerts: saved?.alerts ?? {} };
  } catch {
    return DEFAULTS;
  }
}

export function readPreferences(userId: string): Preferences {
  return parse(readRaw(userId));
}

export function wantsAlert(preferences: Preferences, key: AlertChoice): boolean {
  return (
    preferences.alerts[key] ?? ALERT_CHOICES.find((choice) => choice.key === key)?.initial ?? true
  );
}

/** Returns false when the browser blocks storage. */
export function savePreferences(userId: string, change: Partial<Preferences>): boolean {
  try {
    localStorage.setItem(keyFor(userId), JSON.stringify({ ...readPreferences(userId), ...change }));
    window.dispatchEvent(new Event(CHANGE_EVENT));
    return true;
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function usePreferences(userId: string): Preferences {
  return parse(useSyncExternalStore(subscribe, () => readRaw(userId), () => ""));
}
