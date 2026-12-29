import { useEffect } from "react";

/**
 * Remembers the list a task was opened from. Kept in memory because search text
 * can contain room numbers, which shouldn't go into the URL or browser storage.
 */
interface ReturnPoint {
  href: string;
  label: string;
}

let point: ReturnPoint = { href: "/maintainer/tasks", label: "My tasks" };
let scrollY = 0;
let returning = false;
const listeners = new Set<() => void>();

export const getReturn = () => point;

export function onReturnChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Call when a task is opened from a list. */
export function rememberList(label: string) {
  point = { href: window.location.pathname + window.location.search, label };
  scrollY = window.scrollY;
  listeners.forEach((listener) => listener());
}

export function markReturning() {
  returning = true;
}

/** Scrolls a list back to where it was, once its rows are on screen. */
export function useRestoredScroll(ready: boolean) {
  useEffect(() => {
    if (!ready || !returning) return;
    returning = false;
    const frame = requestAnimationFrame(() => window.scrollTo(0, scrollY));
    return () => cancelAnimationFrame(frame);
  }, [ready]);
}
