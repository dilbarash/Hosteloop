"use client";

import { usePreferences } from "./preferences";

/** Outer wrapper that applies this maintainer's motion setting. */
export function Frame({ userId, children }: { userId: string; children: React.ReactNode }) {
  const { calm } = usePreferences(userId);
  return (
    <div
      data-calm={calm}
      className="maintenance pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0"
    >
      {children}
    </div>
  );
}
