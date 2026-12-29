"use client";

import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Coffee,
  ListOrdered,
  Map as MapIcon,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import type { ComplaintView, PublicUser } from "@/types/hostelloop";
import { CATEGORY_ICONS } from "./icons";
import { LocationPlanner, nearbyText } from "./LocationPlanner";
import { stagger } from "./MotionStyles";
import { Notices } from "./Notices";
import { PlaceFacts } from "./PlaceFacts";
import { savePreferences, usePreferences } from "./preferences";
import { rememberList, useRestoredScroll } from "./returnTo";
import { LoadError, LoadingBlocks } from "./states";
import { usePortal } from "./store";
import { SyncStatus } from "./SyncStatus";
import { TaskCard } from "./TaskCard";
import {
  assignedBlocks,
  currentFacts,
  dueText,
  finishedWithin,
  followUpTime,
  isDueToday,
  isLate,
  isNotStarted,
  isWorkable,
  placeOf,
  recommend,
  teamName,
  uncheckedWithin,
  whyNow,
  workPlan,
} from "./tasks";
import { cardClass, chipClass, headingClass, lightButton, outlineOnNavy, secondaryButton, textLink } from "./ui";

const TODAY = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });
const LIST_NAME = "Dashboard";

function greeting(now: number): string {
  const hour = new Date(now).getHours();
  if (hour < 12) return "Good morning";
  return hour < 17 ? "Good afternoon" : "Good evening";
}

function UpNext({ task, open, now }: { task: ComplaintView; open: ComplaintView[]; now: number }) {
  const Icon = CATEGORY_ICONS[task.category];
  const nearby = nearbyText(task, open);
  const why = whyNow(task, now);
  const due = dueText(task, now);
  const action =
    task.status === "REOPENED"
      ? { label: "Review what went wrong", href: `/maintainer/tasks/${task.id}` }
      : {
          label: task.status === "IN_PROGRESS" ? "Continue work" : "Start work",
          href: `/maintainer/tasks/${task.id}/update?choose=progress`,
        };
  return (
    <section aria-labelledby="up-next" className="mt-4 border-t border-white/15 pt-4">
      <div className="flex items-start gap-3.5">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-white text-[#161618]">
          <Icon className="h-6 w-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-sm text-[#B7C2C0]">
            Up next, {task.ticket_code}
            <PriorityBadge priority={task.priority} />
          </p>
          <h3 id="up-next" className="mt-1 text-lg font-bold break-words sm:text-xl">
            {task.title}
          </h3>
        </div>
      </div>
      <PlaceFacts task={task} />
      <p className="mt-3 text-sm">
        <span className="font-semibold">Why this one: </span>
        <span className="text-[#B7C2C0]">
          {why}
          {why.toLowerCase().includes(due.toLowerCase()) ? null : ` ${due}.`}
        </span>
      </p>
      {nearby ? <p className="mt-1 text-sm text-[#B7C2C0]">{nearby}</p> : null}
      <div className="mt-4 flex gap-2.5 *:flex-1 sm:*:flex-none">
        <Link href={action.href} onClick={() => rememberList(LIST_NAME)} className={lightButton}>
          {action.label}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        {task.status === "REOPENED" ? null : (
          <Link
            href={`/maintainer/tasks/${task.id}`}
            onClick={() => rememberList(LIST_NAME)}
            className={outlineOnNavy}
          >
            View task
          </Link>
        )}
      </div>
    </section>
  );
}

/** Paused work, kept apart from "Up next" because it can't move on its own. */
function OnHold({ tasks, now }: { tasks: { task: ComplaintView; hold: string }[]; now: number }) {
  return (
    <section aria-labelledby="on-hold" className={cardClass}>
      <h2 id="on-hold" className={headingClass}>
        Needs follow-up ({tasks.length})
      </h2>
      <ul className="mt-2 divide-y divide-[#F0EFEA]">
        {tasks.map(({ task, hold }) => {
          const day = followUpTime(hold);
          return (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 basis-64 text-sm">
                <p className="font-semibold break-words text-[#161618]">{task.title}</p>
                <p className="text-[#5C5C62]">{placeOf(task)}</p>
                <p className="mt-1 break-words whitespace-pre-line text-[#161618]">{hold}</p>
                {(day !== null && day <= now) || isLate(task, now) || task.is_escalated ? (
                  <p className="mt-1 font-semibold text-rose-700">
                    {[
                      day !== null && day <= now && "Follow-up is due",
                      isLate(task, now) && dueText(task, now),
                      task.is_escalated && "Escalated",
                    ]
                      .filter(Boolean)
                      .join(". ")}
                  </p>
                ) : null}
              </div>
              <Link
                href={`/maintainer/tasks/${task.id}`}
                onClick={() => rememberList(LIST_NAME)}
                className={secondaryButton}
              >
                Review hold
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Dashboard({ user }: { user: PublicUser }) {
  const { store, tasks, facts, checking, now, error } = usePortal(user.id);
  const { locationFirst, compact } = usePreferences(user.id);
  useRestoredScroll(tasks !== null);
  if (!tasks) {
    return error ? (
      <LoadError message={error} onRetry={() => void store.refresh(true)} />
    ) : (
      <LoadingBlocks label="Loading your tasks" />
    );
  }

  const open = recommend(tasks.filter(isWorkable), facts, now);
  const held = open.flatMap((task) => {
    const hold = currentFacts(task, facts)?.hold;
    return hold ? [{ task, hold }] : [];
  });
  const ready = open.filter((t) => !held.some((h) => h.task === t));
  // Until its details load, started work might be on hold, so don't recommend it yet.
  const next = ready.find(
    (t) => !checking || t.status !== "IN_PROGRESS" || currentFacts(t, facts) !== null
  );
  const unchecked = uncheckedWithin(tasks, facts, 7, now);
  const late = open.filter((t) => isLate(t, now)).length;
  const today = open.filter((t) => isDueToday(t, now)).length;
  const completed = tasks.filter((t) => finishedWithin(t, facts, 7, now)).length;
  const awaiting = tasks.filter((t) => t.status === "AWAITING_VERIFICATION").length;
  const kpis: { label: string; hint: string; value: number; icon: LucideIcon; href: string }[] = [
    {
      label: "Assigned Tasks",
      hint: "Not started yet",
      value: open.filter(isNotStarted).length,
      icon: ClipboardList,
      href: "/maintainer/tasks?tab=assigned",
    },
    {
      label: "In Progress",
      hint: "Started or on hold",
      value: open.filter((t) => t.status === "IN_PROGRESS").length,
      icon: Wrench,
      href: "/maintainer/tasks?tab=progress",
    },
    {
      label: "Completed Last 7 Days",
      hint: unchecked > 0 ? `${unchecked} more being checked` : "By the day you finished",
      value: completed,
      icon: CheckCircle2,
      href: "/maintainer/history?days=7",
    },
    {
      label: "Overdue",
      hint: "Past the due date",
      value: late,
      icon: AlertTriangle,
      href: "/maintainer/tasks?tab=overdue",
    },
  ];
  const summary = [
    `${open.length} open ${open.length === 1 ? "task" : "tasks"}`,
    late > 0 && `${late} overdue`,
    today > 0 && `${today} due today`,
    awaiting > 0 && `${awaiting} with students to check`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      {error ? <SyncStatus userId={user.id} /> : null}
      <section className="hl-rise rounded-lg bg-[#142322] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-x-6">
          <div className="min-w-0">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              {greeting(now)}, {user.full_name.split(" ")[0]}
            </h2>
            <p className="mt-0.5 text-sm text-[#B7C2C0]">
              {TODAY.format(now)}. {teamName(user)}, {assignedBlocks(user, tasks)}.
            </p>
          </div>
          {error ? null : <SyncStatus userId={user.id} onNavy />}
        </div>
        {next ? <UpNext task={next} open={open} now={now} /> : null}
      </section>

      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {kpis.map(({ label, hint, value, icon: Icon, href }, i) => {
          const alert = label === "Overdue" && value > 0;
          return (
            <li key={label} style={stagger(i)} className="hl-rise">
              <Link
                href={href}
                className={`flex h-full flex-col rounded-lg p-4 ring-1 transition-shadow hover:ring-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C4946] ${
                  alert
                    ? "bg-rose-50 text-rose-800 ring-rose-300 hover:ring-rose-500"
                    : "bg-white text-[#161618] ring-[#E2E0DA] hover:ring-[#1C4946]"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span key={value} className="hl-pop text-3xl font-bold tabular-nums">
                    {value}
                  </span>
                  <Icon className="h-6 w-6 opacity-70" aria-hidden="true" />
                </span>
                <span className="mt-1.5 text-sm font-semibold">{label}</span>
                <span className={`mt-0.5 text-xs ${alert ? "" : "text-[#5C5C62]"}`}>{hint}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      {held.length > 0 ? <OnHold tasks={held} now={now} /> : null}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={headingClass}>My Today&apos;s Tasks</h2>
              <p className="text-sm text-[#5C5C62]">{summary}</p>
            </div>
            {open.length > 0 ? (
              <div role="group" aria-label="Arrange tasks" className="flex gap-2">
                {[
                  { byPlace: false, label: "Priority order", icon: ListOrdered },
                  { byPlace: true, label: "By location", icon: MapIcon },
                ].map(({ byPlace, label, icon: Icon }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={locationFirst === byPlace}
                    onClick={() => savePreferences(user.id, { locationFirst: byPlace })}
                    className={`${chipClass} gap-2`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {open.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={Coffee}
                title="You're all caught up"
                description={
                  awaiting > 0
                    ? "Students are checking your finished work. New tasks appear here when the warden assigns them."
                    : "New tasks appear here as soon as the warden assigns them to you."
                }
                action={
                  <Link href="/maintainer/history" className={secondaryButton}>
                    See completed work
                  </Link>
                }
              />
            </div>
          ) : locationFirst ? (
            <div className="mt-4">
              <LocationPlanner tasks={open} facts={facts} now={now} compact={compact} listName={LIST_NAME} />
            </div>
          ) : (
            workPlan(ready, now).map((group) => (
              <div key={group.key} className="mt-5">
                <h3 className="text-sm font-semibold text-[#5C5C62]">
                  {group.title} ({group.tasks.length})
                </h3>
                <ul className="mt-2 space-y-3">
                  {group.tasks.map((t, i) => (
                    <TaskCard key={t.id} task={t} facts={facts} now={now} index={i} compact={compact} listName={LIST_NAME} />
                  ))}
                </ul>
              </div>
            ))
          )}
          {open.length > 0 ? (
            <Link href="/maintainer/tasks" className={`${textLink} mt-4 inline-flex min-h-11 items-center`}>
              Search and filter all tasks
            </Link>
          ) : null}
        </section>
        <Notices userId={user.id} />
      </div>
    </div>
  );
}
