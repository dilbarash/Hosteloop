"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, X } from "lucide-react";
import { formatGap } from "./tasks";
import { usePortal } from "./store";
import { textLink } from "./ui";

export function AlertCentre({ userId }: { userId: string }) {
  const { store, alerts, now } = usePortal(userId);
  const [open, setOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const unread = alerts.filter((a) => !a.read);

  // Close when Next hides this page, so it isn't open on return.
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      bell.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const markRead = (id?: string) =>
    store.editAlerts((all) => all.map((a) => (!id || a.id === id ? { ...a, read: true } : a)));

  return (
    <div ref={wrapper} className="relative">
      <button
        ref={bell}
        type="button"
        aria-expanded={open}
        aria-label={unread.length ? `Alerts, ${unread.length} unread` : "Alerts"}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl text-[#142B50] hover:bg-[#E8EEF8] focus-visible:outline-2 focus-visible:outline-[#1D4E89]"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unread.length > 0 ? (
          <span
            key={unread.length}
            className="hl-pop absolute top-1 right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-700 px-1 text-xs font-bold text-white"
          >
            {unread.length}
          </span>
        ) : null}
      </button>
      <p className="sr-only" aria-live="polite">
        {unread[0]?.text}
      </p>

      {open ? (
        <section
          aria-labelledby={titleId}
          className="absolute top-full right-0 mt-2 w-[min(22rem,calc(100vw-2rem))] rounded-2xl bg-white p-4 shadow-xl ring-1 ring-[#DCE4F0]"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="font-bold text-[#142B50]">
              Alerts
            </h2>
            {alerts.length > 0 ? (
              <span className="flex gap-4">
                {unread.length > 0 ? (
                  <button type="button" onClick={() => markRead()} className={`${textLink} min-h-11`}>
                    Mark all read
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => store.editAlerts(() => [])}
                  className={`${textLink} min-h-11`}
                >
                  Clear all
                </button>
              </span>
            ) : null}
          </div>
          {alerts.length === 0 ? (
            <p className="mt-2 text-sm text-[#43536B]">
              Nothing new. Changes to your tasks show up here.
            </p>
          ) : (
            <ul className="mt-2 max-h-[55vh] divide-y divide-[#E8EEF8] overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-start gap-2 py-1">
                  <Link
                    href={a.taskId ? `/maintainer/tasks/${a.taskId}` : "/maintainer#notices"}
                    onClick={() => {
                      markRead(a.id);
                      setOpen(false);
                    }}
                    className={`min-h-11 min-w-0 flex-1 rounded-lg py-2 text-sm break-words text-[#142B50] hover:underline focus-visible:outline-2 focus-visible:outline-[#1D4E89] ${
                      a.read ? "" : "font-semibold"
                    }`}
                  >
                    {a.text}
                    <span className="mt-0.5 block text-xs font-normal text-[#5B6B82]">
                      {a.read ? "" : "Unread, "}
                      {formatGap(Math.max(0, now - a.at))} ago
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Dismiss: ${a.text}`}
                    onClick={() => store.editAlerts((all) => all.filter((x) => x.id !== a.id))}
                    className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#5B6B82] hover:bg-[#E8EEF8] focus-visible:outline-2 focus-visible:outline-[#1D4E89]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-[#5B6B82]">
            Kept on this device. Alerts only arrive while HostelLoop is open.
          </p>
        </section>
      ) : null}
    </div>
  );
}
