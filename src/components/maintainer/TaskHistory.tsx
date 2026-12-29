"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Camera, ChevronRight, History, RotateCcw, Search } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { COMPLAINT_CATEGORIES } from "@/lib/constants";
import type { ComplaintView } from "@/types/hostelloop";
import { CATEGORY_ICONS } from "./icons";
import { rememberList, useRestoredScroll } from "./returnTo";
import { LoadError, LoadingBlocks } from "./states";
import { usePortal } from "./store";
import { SyncStatus } from "./SyncStatus";
import {
  completion,
  currentFacts,
  finishedWithin,
  uncheckedWithin,
  formatGap,
  isFinished,
  matchesSearch,
  placeOf,
  type FactsById,
} from "./tasks";
import { cardClass, chipClass, fieldClass, formatDate, headingClass, labelClass, secondaryButton } from "./ui";

const PERIODS = [
  { days: null, label: "Any time" },
  { days: 7, label: "Last 7 days" },
  { days: 30, label: "Last 30 days" },
] as const;

function setParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", `/maintainer/history${query ? `?${query}` : ""}`);
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function Insights({ tasks, facts, now }: { tasks: ComplaintView[]; facts: FactsById; now: number }) {
  const finished = tasks.filter(isFinished);
  const counts = COMPLAINT_CATEGORIES.map((category) => ({
    category,
    count: finished.filter((t) => t.category === category).length,
  }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
  const times = finished.flatMap((t) => {
    const f = currentFacts(t, facts);
    const gap = f?.assignedAt && f.firstCompletedAt ? Date.parse(f.firstCompletedAt) - Date.parse(f.assignedAt) : -1;
    return gap > 0 ? [gap] : [];
  });
  const typical = median(times);
  const unchecked = uncheckedWithin(finished, facts, 7, now);
  const stats = [
    {
      value: finished.filter((t) => finishedWithin(t, facts, 7, now)).length,
      label: `Sent to students in the last 7 days${unchecked > 0 ? `, ${unchecked} still being checked` : ""}`,
    },
    {
      value: finished.filter((t) => t.status === "AWAITING_VERIFICATION").length,
      label: "Waiting for a student to check",
    },
    {
      value: tasks.filter((t) => t.reopen_reason).length,
      label: "Tasks sent back at least once",
    },
    {
      value: typical === null ? "Not enough data" : formatGap(typical),
      label:
        typical === null
          ? "Typical time to finish"
          : `Typical time from assignment to first completion, from ${times.length} ${times.length === 1 ? "repair" : "repairs"}`,
    },
  ];
  const most = counts[0]?.count ?? 1;

  return (
    <section className={`${cardClass} mb-6`}>
      <h2 className={headingClass}>Your work at a glance</h2>
      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
          {stats.map(({ value, label }) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-[#5B6B82]">{label}</dt>
              <dd className="text-xl font-bold text-[#142B50]">{value}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h3 className="text-sm font-semibold text-[#142B50]">Finished work by type</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {counts.map(({ category, count }) => (
              <li key={category}>
                <span className="flex justify-between text-[#43536B]">
                  {category}
                  <span className="font-semibold text-[#142B50]">{count}</span>
                </span>
                <span className="mt-1 block h-2 rounded-full bg-[#E8EEF8]" aria-hidden="true">
                  <span
                    className="block h-2 rounded-full bg-[#1D4E89]"
                    style={{ width: `${(count / most) * 100}%` }}
                  />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function TaskHistory({ userId }: { userId: string }) {
  const { store, tasks, facts, checking, now, error } = usePortal(userId);
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  useRestoredScroll(tasks !== null);

  if (!tasks) {
    return error ? (
      <LoadError message={error} onRetry={() => void store.refresh(true)} />
    ) : (
      <LoadingBlocks label="Loading your history" />
    );
  }

  const finished = tasks.filter(isFinished);
  if (finished.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No completed tasks yet"
        description="Tasks appear here after you mark the work completed."
        action={
          <Link href="/maintainer/tasks" className={secondaryButton}>
            See my tasks
          </Link>
        }
      />
    );
  }

  const period = PERIODS.find((p) => String(p.days) === params.get("days")) ?? PERIODS[0];
  const status = params.get("status");
  const block = params.get("block");
  const type = params.get("type");
  const rows = finished
    .filter(
      (t) =>
        (period.days === null || finishedWithin(t, facts, period.days, now)) &&
        (!status || (status === "closed") === (t.status === "CLOSED")) &&
        (!block || t.block === block) &&
        (!type || t.category === type) &&
        matchesSearch(t, search)
    )
    .sort((a, b) => Date.parse(completion(b, facts).at) - Date.parse(completion(a, facts).at));

  const selects = [
    {
      key: "status",
      label: "Stage",
      value: status,
      options: [
        ["awaiting", "Awaiting verification"],
        ["closed", "Closed"],
      ],
    },
    {
      key: "block",
      label: "Block",
      value: block,
      options: [...new Set(finished.map((t) => t.block))].sort().map((b) => [b, `Block ${b}`]),
    },
    {
      key: "type",
      label: "Type",
      value: type,
      options: COMPLAINT_CATEGORIES.map((c) => [c, c]),
    },
  ];

  return (
    <div>
      {error ? (
        <div className="mb-4">
          <SyncStatus userId={userId} />
        </div>
      ) : null}
      <Insights tasks={tasks} facts={facts} now={now} />

      <label className="relative block">
        <span className="sr-only">Search completed tasks</span>
        <Search
          className="absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-[#5B6B82]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Problem, code, room or floor"
          className={`${fieldClass} mt-0! pl-11!`}
        />
      </label>
      <div role="group" aria-label="Filter by date completed" className="mt-4 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.label}
            type="button"
            aria-pressed={p === period}
            onClick={() => setParams({ days: p.days === null ? null : String(p.days) })}
            className={chipClass}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {selects.map(({ key, label, value, options }) => (
          <label key={key} className={`${labelClass} first:col-span-2 sm:first:col-span-1`}>
            {label}
            <select
              value={value ?? ""}
              onChange={(e) => setParams({ [key]: e.target.value })}
              className={fieldClass}
            >
              <option value="">Any</option>
              {options.map(([optionValue, text]) => (
                <option key={optionValue} value={optionValue}>
                  {text}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <p aria-live="polite" className="mt-5 text-sm text-[#43536B]">
        {rows.length} completed {rows.length === 1 ? "task" : "tasks"}.
        {period.days !== null && uncheckedWithin(finished, facts, period.days, now) > 0
          ? ` ${uncheckedWithin(finished, facts, period.days, now)} more may belong here once their repair dates load.`
          : checking
            ? " Checking repair dates…"
            : ""}
      </p>
      <div className="mt-2">
        {rows.length === 0 ? (
          <EmptyState
            icon={History}
            title="No completed tasks match"
            description="Try a different word, or reset the filters."
            action={
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setParams({ days: null, status: null, block: null, type: null });
                }}
                className={secondaryButton}
              >
                Reset filters
              </button>
            }
          />
        ) : (
          <ul className="divide-y divide-[#E8EEF8] rounded-2xl bg-white ring-1 ring-[#DCE4F0]">
            {rows.map((t) => {
              const Icon = CATEGORY_ICONS[t.category];
              const done = completion(t, facts);
              const known = currentFacts(t, facts);
              return (
                <li key={t.id}>
                  <Link
                    href={`/maintainer/tasks/${t.id}`}
                    onClick={() => rememberList("Task history")}
                    className="group flex items-start gap-3.5 p-4 transition-colors hover:bg-[#F7F9FC] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1D4E89] sm:p-5"
                  >
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#1D4E89]">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <span className="font-semibold break-words text-[#142B50]">{t.title}</span>
                        <StatusBadge status={t.status} />
                      </span>
                      <span className="mt-1 block text-sm text-[#43536B]">
                        {t.ticket_code}, {placeOf(t)}
                      </span>
                      {t.resolution_remarks ? (
                        <span className="mt-1.5 line-clamp-2 text-sm break-words text-[#0F1E36]">
                          {t.resolution_remarks}
                        </span>
                      ) : null}
                      <span className="mt-1.5 block text-sm text-[#5B6B82]">
                        {done.exact ? "Completed" : "Last changed"} {formatDate(done.at)}.
                        {t.closed_at ? ` Closed ${formatDate(t.closed_at)}.` : ""}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-[#142B50]">
                        {known?.hasRepairPhoto ? (
                          <span className="inline-flex items-center gap-1">
                            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                            Repair photo
                          </span>
                        ) : null}
                        {known && known.attempts > 1 ? (
                          <span className="inline-flex items-center gap-1">
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                            {known.attempts} repairs
                          </span>
                        ) : null}
                      </span>
                    </span>
                    <ChevronRight className="mt-3 h-5 w-5 shrink-0 text-[#5B6B82]" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
