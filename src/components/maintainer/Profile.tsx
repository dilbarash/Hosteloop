"use client";

import { useId, useState } from "react";
import { Loader2, LogOut } from "lucide-react";
import type { PublicUser } from "@/types/hostelloop";
import {
  ALERT_CHOICES,
  savePreferences,
  SORTS,
  usePreferences,
  wantsAlert,
  type Preferences,
  type SortKey,
} from "./preferences";
import { clearPortal, usePortal } from "./store";
import { assignedBlocks, teamName } from "./tasks";
import { cardClass, ErrorNote, fieldClass, headingClass, labelClass, primaryButton } from "./ui";

function Switch({ label, hint, on, onChange }: {
  label: string;
  hint?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <li className="flex items-center justify-between gap-4 py-2">
      <span>
        <span id={id} className="block text-sm font-medium text-[#142B50]">
          {label}
        </span>
        {hint ? (
          <span id={`${id}-hint`} className="block text-sm text-[#5B6B82]">
            {hint}
          </span>
        ) : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={id}
        aria-describedby={hint ? `${id}-hint` : undefined}
        onClick={() => onChange(!on)}
        className="group flex h-11 w-14 shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-[#1D4E89]"
      >
        <span className="flex h-7 w-12 items-center rounded-full bg-[#7388A6] p-1 transition-colors group-aria-checked:bg-[#142B50] motion-reduce:transition-none">
          <span className="h-5 w-5 rounded-full bg-white transition-transform group-aria-checked:translate-x-5 motion-reduce:transition-none" />
        </span>
      </button>
    </li>
  );
}

export function Profile({ user }: { user: PublicUser }) {
  const { tasks, error: loadError } = usePortal(user.id);
  const preferences = usePreferences(user.id);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save(change: Partial<Preferences>) {
    setError(
      savePreferences(user.id, change)
        ? null
        : "Your browser is blocking storage, so this setting can't be saved."
    );
  }

  async function logout() {
    setLeaving(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      clearPortal(user.id);
      // A full load, because the kept login page would still show "signing in".
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- see above
      window.location.assign("/login");
    } catch {
      setError("Couldn't log you out. Check your connection and try again.");
    } finally {
      setLeaving(false);
    }
  }

  const blocks = tasks ? assignedBlocks(user, tasks) : loadError ? "Unavailable" : "Loading…";
  const facts = [
    ["Team", teamName(user)],
    ["Blocks with open work", `${blocks[0].toUpperCase()}${blocks.slice(1)}`],
    ["Login", user.email],
    ["Contact", "Not added (demo account)"],
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <section className="flex items-center gap-4 rounded-3xl bg-[#142B50] p-5 text-white sm:p-7">
        <span
          aria-hidden="true"
          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white text-xl font-bold text-[#142B50]"
        >
          {user.full_name
            .split(" ")
            .map((part) => part[0])
            .slice(0, 2)
            .join("")}
        </span>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold break-words">{user.full_name}</h2>
          <p className="text-blue-100">{teamName(user)}</p>
        </div>
      </section>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
        <section className={cardClass}>
          <h3 className={headingClass}>Your details</h3>
          <dl className="mt-2 divide-y divide-[#E8EEF8] text-sm">
            {facts.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-3">
                <dt className="text-[#5B6B82]">{term}</dt>
                <dd className="min-w-0 text-right font-medium break-words text-[#142B50]">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={`${cardClass} lg:row-span-2`}>
          <h3 className={headingClass}>Notification preferences</h3>
          <p className="mt-1 text-sm text-[#5B6B82]">
            Choose what the bell shows while HostelLoop is open. Saved on this device only.
          </p>
          <ul className="mt-3 divide-y divide-[#E8EEF8]">
            {ALERT_CHOICES.map(({ key, label }) => (
              <Switch
                key={key}
                label={label}
                on={wantsAlert(preferences, key)}
                onChange={(on) => save({ alerts: { ...preferences.alerts, [key]: on } })}
              />
            ))}
          </ul>
        </section>

        <section className={cardClass}>
          <h3 className={headingClass}>Display</h3>
          <p className="mt-1 text-sm text-[#5B6B82]">Saved on this device only.</p>
          <label className={`${labelClass} mt-3`}>
            Sort my tasks by
            <select
              value={preferences.sort}
              onChange={(e) => save({ sort: e.target.value as SortKey })}
              className={fieldClass}
            >
              {SORTS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <ul className="mt-3 divide-y divide-[#E8EEF8]">
            <Switch
              label="Show the dashboard by location"
              on={preferences.locationFirst}
              onChange={(locationFirst) => save({ locationFirst })}
            />
            <Switch
              label="Compact task list"
              on={preferences.compact}
              onChange={(compact) => save({ compact })}
            />
            <Switch label="Reduce motion" on={preferences.calm} onChange={(calm) => save({ calm })} />
            <Switch
              label="Keep unfinished updates"
              hint="Holds your text for 24 hours, until you send it or close the tab."
              on={preferences.drafts}
              onChange={(drafts) => save({ drafts })}
            />
          </ul>
        </section>
      </div>

      {error ? (
        <div className="mt-4">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      <button
        type="button"
        onClick={logout}
        disabled={leaving}
        className={`${primaryButton} mt-4 w-full sm:w-auto`}
      >
        {leaving ? (
          <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
        ) : (
          <LogOut className="h-4 w-4" aria-hidden="true" />
        )}
        {leaving ? "Logging out…" : "Log out"}
      </button>
    </div>
  );
}
