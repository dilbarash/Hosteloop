"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ListOrdered, Map as MapIcon, Search, SlidersHorizontal, Wrench } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { COMPLAINT_CATEGORIES } from "@/lib/constants";
import type { ComplaintView } from "@/types/hostelloop";
import { LocationPlanner } from "./LocationPlanner";
import { SORTS, usePreferences, type SortKey } from "./preferences";
import { rememberList, useRestoredScroll } from "./returnTo";
import { LoadError, LoadingBlocks } from "./states";
import { usePortal } from "./store";
import { SyncStatus } from "./SyncStatus";
import { DueText, Flags, TaskCard } from "./TaskCard";
import {
  byDeadline,
  byAge,
  currentFacts,
  dueTime,
  floorName,
  isDueToday,
  isLate,
  isNotStarted,
  isWorkable,
  matchesSearch,
  placeOf,
  PRIORITY_RANK,
  recommend,
  wasSentBack,
  type FactsById,
} from "./tasks";
import { chipClass, fieldClass, labelClass, secondaryButton, textLink } from "./ui";

const TABS: {
  key: string;
  label: string;
  empty: string;
  test: (t: ComplaintView, now: number) => boolean;
}[] = [
  {
    key: "all",
    label: "All",
    empty: "The warden hasn't assigned you any open tasks.",
    test: (t) => isWorkable(t) || t.status === "AWAITING_VERIFICATION",
  },
  { key: "assigned", label: "Assigned", empty: "You've started every task.", test: isNotStarted },
  {
    key: "progress",
    label: "In Progress",
    empty: "You haven't started any tasks yet.",
    test: (t) => t.status === "IN_PROGRESS",
  },
  { key: "overdue", label: "Overdue", empty: "Nothing is past its due date.", test: isLate },
  {
    key: "awaiting",
    label: "Awaiting Verification",
    empty: "No student is checking your work right now.",
    test: (t) => t.status === "AWAITING_VERIFICATION",
  },
];

const ONLY: {
  key: string;
  label: string;
  test: (t: ComplaintView, now: number, facts: FactsById) => boolean;
}[] = [
  { key: "high", label: "High priority", test: (t) => t.priority === "HIGH" },
  { key: "today", label: "Due today", test: isDueToday },
  { key: "hold", label: "On hold", test: (t, _, facts) => Boolean(currentFacts(t, facts)?.hold) },
  { key: "reopened", label: "Reopened", test: wasSentBack },
  { key: "escalated", label: "Escalated", test: (t) => t.is_escalated },
  { key: "nodate", label: "No due date", test: (t) => isWorkable(t) && dueTime(t) === null },
];

const FILTER_KEYS = ["only", "block", "floor", "type"];

/** Updates the URL without adding history entries. Search text stays out of it. */
function setParams(changes: Record<string, string | null>) {
  const params = new URLSearchParams(window.location.search);
  for (const [key, value] of Object.entries(changes)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  const query = params.toString();
  window.history.replaceState(null, "", `/maintainer/tasks${query ? `?${query}` : ""}`);
}

function order(tasks: ComplaintView[], sort: SortKey, facts: FactsById, now: number) {
  const ranked = recommend(tasks, facts, now);
  if (sort === "deadline") return ranked.sort(byDeadline);
  if (sort === "priority") {
    return ranked.sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }
  if (sort === "oldest") return ranked.sort(byAge);
  if (sort === "location") {
    return ranked.sort(
      (a, b) =>
        a.block.localeCompare(b.block) ||
        a.floor - b.floor ||
        a.room_number.localeCompare(b.room_number, undefined, { numeric: true })
    );
  }
  return ranked;
}

export function TaskBoard({ userId }: { userId: string }) {
  const { store, tasks, facts, now, error } = usePortal(userId);
  const preferences = usePreferences(userId);
  const params = useSearchParams();
  const [search, setSearch] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  useRestoredScroll(tasks !== null);

  if (!tasks) {
    return error ? (
      <LoadError message={error} onRetry={() => void store.refresh(true)} />
    ) : (
      <LoadingBlocks label="Loading your tasks" />
    );
  }

  const active = TABS.find((t) => t.key === params.get("tab")) ?? TABS[0];
  const only = ONLY.find((o) => o.key === params.get("only"));
  const block = params.get("block");
  const floor = params.get("floor");
  const type = params.get("type");
  const sort = SORTS.find((s) => s.key === params.get("sort"))?.key ?? preferences.sort;
  const byPlace = params.get("view") === "location";

  const current = tasks.filter((t) => TABS[0].test(t, now));
  const blocks = [...new Set(current.map((t) => t.block))].sort();
  const floors = [
    ...new Set(current.filter((t) => !block || t.block === block).map((t) => t.floor)),
  ].sort((a, b) => a - b);
  const rows = order(
    tasks.filter(
      (t) =>
        active.test(t, now) &&
        (!only || only.test(t, now, facts)) &&
        (!block || t.block === block) &&
        (!floor || String(t.floor) === floor) &&
        (!type || t.category === type) &&
        matchesSearch(t, search)
    ),
    byPlace ? "recommended" : sort,
    facts,
    now
  );
  const filterCount = [only, block, floor, type].filter(Boolean).length;
  const narrowed = filterCount > 0 || search.trim() !== "";

  function reset() {
    setSearch("");
    setParams(Object.fromEntries(FILTER_KEYS.map((key) => [key, null])));
  }

  const selects = [
    { key: "block", label: "Block", value: block, options: blocks.map((b) => [b, `Block ${b}`]) },
    { key: "floor", label: "Floor", value: floor, options: floors.map((f) => [String(f), floorName(f)]) },
    { key: "type", label: "Type", value: type, options: COMPLAINT_CATEGORIES.map((c) => [c, c]) },
  ];

  return (
    <div>
      {error ? (
        <div className="mb-4">
          <SyncStatus userId={userId} />
        </div>
      ) : null}
      <div className="flex gap-2">
        <label className="relative block flex-1">
          <span className="sr-only">Search your tasks</span>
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
        <button
          type="button"
          aria-expanded={showFilters}
          onClick={() => setShowFilters((value) => !value)}
          className={`${secondaryButton} min-h-12`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Filters</span>
          {filterCount > 0 ? <span>({filterCount})</span> : null}
        </button>
      </div>

      <div
        role="group"
        aria-label="Filter by stage"
        className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={tab === active}
            onClick={() => setParams({ tab: tab.key === "all" ? null : tab.key })}
            className={`${chipClass} shrink-0`}
          >
            {tab.label} {tasks.filter((t) => tab.test(t, now)).length}
          </button>
        ))}
      </div>

      {showFilters ? (
        <div className="hl-rise mt-3 rounded-2xl bg-white p-4 ring-1 ring-[#DCE4F0] sm:p-5">
          <div role="group" aria-label="Show only" className="flex flex-wrap gap-2">
            {ONLY.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={o === only}
                onClick={() => setParams({ only: o === only ? null : o.key })}
                className={chipClass}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {selects.map(({ key, label, value, options }) => (
              <label key={key} className={labelClass}>
                {label}
                <select
                  value={value ?? ""}
                  onChange={(e) =>
                    setParams({ [key]: e.target.value, ...(key === "block" ? { floor: null } : {}) })
                  }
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
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p aria-live="polite" className="text-sm text-[#43536B]">
          {rows.length} {rows.length === 1 ? "task" : "tasks"}
          {narrowed ? (
            <>
              {" "}
              found.{" "}
              <button type="button" onClick={reset} className={`${textLink} min-h-11`}>
                Reset filters
              </button>
            </>
          ) : null}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {byPlace ? null : (
            <label className="flex items-center gap-2 text-sm text-[#43536B]">
              Sort
              <select
                value={sort}
                onChange={(e) => setParams({ sort: e.target.value })}
                className={`${fieldClass} mt-0! w-auto!`}
              >
                {SORTS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            type="button"
            onClick={() => setParams({ view: byPlace ? null : "location" })}
            className={`${secondaryButton} min-h-12`}
          >
            {byPlace ? (
              <ListOrdered className="h-4 w-4" aria-hidden="true" />
            ) : (
              <MapIcon className="h-4 w-4" aria-hidden="true" />
            )}
            {byPlace ? "Show list" : "By location"}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {rows.length === 0 ? (
          <EmptyState
            icon={Wrench}
            title={narrowed ? "No tasks match" : "Nothing here"}
            description={
              narrowed ? "Try a different word, or reset the filters." : active.empty
            }
            action={
              narrowed ? (
                <button type="button" onClick={reset} className={secondaryButton}>
                  Reset filters
                </button>
              ) : null
            }
          />
        ) : byPlace ? (
          <LocationPlanner
            key={block}
            tasks={rows}
            facts={facts}
            now={now}
            compact={preferences.compact}
            listName="My tasks"
            startBlock={block}
          />
        ) : (
          <>
            <ul className="space-y-3 lg:hidden">
              {rows.map((t, i) => (
                <TaskCard key={t.id} task={t} facts={facts} now={now} index={i} compact={preferences.compact} />
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-2xl bg-white ring-1 ring-[#DCE4F0] lg:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#E8EEF8] text-[#142B50]">
                  <tr>
                    {["Task", "Location", "Priority", "Status", "Due"].map((h) => (
                      <th key={h} scope="col" className="px-5 py-3 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EEF8]">
                  {rows.map((t) => (
                    <tr key={t.id} className="align-top transition-colors hover:bg-[#F7F9FC]">
                      <td className={`max-w-xs px-5 ${preferences.compact ? "py-2.5" : "py-4"}`}>
                        <Link
                          href={`/maintainer/tasks/${t.id}`}
                          onClick={() => rememberList("My tasks")}
                          className={`${textLink} break-words`}
                        >
                          {t.title}
                        </Link>
                        <span className="mt-1 block text-xs text-[#5B6B82]">
                          {t.ticket_code}, {t.category}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[#43536B]">{placeOf(t)}</td>
                      <td className="px-5 py-4">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className="px-5 py-4">
                        <span className="flex flex-col items-start gap-1.5">
                          <StatusBadge status={t.status} />
                          <Flags task={t} facts={facts} />
                        </span>
                      </td>
                      <td className="px-5 py-4 text-[#43536B]">
                        <DueText task={t} facts={facts} now={now} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
