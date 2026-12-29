"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { DAY_MS, formatGap } from "./tasks";
import { usePortal } from "./store";
import { formatDate, formatTime, secondaryButton } from "./ui";

/** Says how fresh the screen is, and offers a retry when updates are failing. */
export function SyncStatus({ userId, onNavy = false }: { userId: string; onNavy?: boolean }) {
  const { store, syncedAt, now, refreshing, error, reconnected } = usePortal(userId);
  if (syncedAt === null) return null;
  const age = now - syncedAt;
  const refresh = () => void store.refresh(true);

  if (error) {
    return (
      <div
        role="status"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-[#142B50]"
      >
        <p className="flex min-w-0 items-start gap-2.5">
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <span className="block font-semibold">Connection interrupted</span>
            Showing tasks from {age < DAY_MS ? formatTime(syncedAt) : formatDate(syncedAt)}. They may
            have changed since.
          </span>
        </p>
        <button type="button" onClick={refresh} disabled={refreshing} className={secondaryButton}>
          {refreshing ? "Reconnecting…" : "Try again"}
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={refresh}
      aria-label="Refresh tasks"
      className={`inline-flex min-h-11 items-center gap-2 rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-offset-2 ${
        onNavy
          ? "text-blue-100 hover:text-white focus-visible:outline-white"
          : "text-[#5B6B82] hover:text-[#142B50] focus-visible:outline-[#1D4E89]"
      }`}
    >
      <RefreshCw
        className={`h-4 w-4 ${refreshing ? "motion-safe:animate-spin" : ""}`}
        aria-hidden="true"
      />
      <span role={reconnected ? "status" : undefined}>
        {reconnected
          ? "Back online, tasks updated"
          : age < 60_000
            ? "Updated just now"
            : `Updated ${formatGap(age)} ago`}
      </span>
    </button>
  );
}
