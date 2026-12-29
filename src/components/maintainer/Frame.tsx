"use client";

import { useEffect } from "react";
import { usePreferences } from "./preferences";
import { cleanUpAfterSignOut } from "./store";

/** Outer wrapper that applies this maintainer's motion setting. */
export function Frame({ userId, children }: { userId: string; children: React.ReactNode }) {
  const { calm } = usePreferences(userId);
  // Runs when this page is left. The address has changed by the time the timer fires.
  useEffect(
    () => () => {
      setTimeout(() => cleanUpAfterSignOut(userId), 50);
    },
    [userId]
  );
  return (
    <div
      data-calm={calm}
      className="maintenance pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
    >
      {children}
    </div>
  );
}
