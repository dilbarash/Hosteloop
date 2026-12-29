import { useEffect } from "react";
import { REFRESH_MS } from "./ui";

/**
 * Runs `task` now, on a timer while the tab is visible, and again when the
 * maintainer comes back to the tab. Runs never overlap. A null interval runs it
 * once each time the screen opens.
 */
export function usePolling(
  task: (signal: AbortSignal, background: boolean) => Promise<void>,
  enabled = true,
  intervalMs: number | null = REFRESH_MS
) {
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let busy = false;

    async function run(background: boolean) {
      if (busy || document.hidden && background) return;
      busy = true;
      try {
        await task(controller.signal, background);
      } finally {
        busy = false;
      }
    }

    const refresh = () => void run(true);
    void run(false);
    if (intervalMs === null) return () => controller.abort();
    const timer = setInterval(refresh, intervalMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [task, enabled, intervalMs]);
}
