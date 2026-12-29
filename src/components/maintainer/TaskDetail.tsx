"use client";

import Link from "next/link";
import {
  ArrowRight,
  ClipboardList,
  Lock,
  PauseCircle,
  PenLine,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { ANONYMISED_REPORTER_LABEL, LIFECYCLE_STEPS, STATUS_LABELS } from "@/lib/constants";
import type { ComplaintDetailView } from "@/types/hostelloop";
import { Evidence } from "./Evidence";
import { nearbyText } from "./LocationPlanner";
import { MessageBox } from "./MessageBox";
import { PlaceFacts } from "./PlaceFacts";
import { BackToList, LoadError, LoadingBlocks } from "./states";
import { usePortal, useTaskDetail } from "./store";
import { DueText } from "./TaskCard";
import { attemptsOf, holdReason, isWorkable, wasSentBack } from "./tasks";
import { TicketPhoto } from "./TicketPhoto";
import { Timeline } from "./Timeline";
import { cardClass, formatDate, headingClass, lightButton, primaryButton, textLink } from "./ui";

/** Everything needed before a second visit, without reading the timeline. */
function SentBack({ task, wardenNote }: { task: ComplaintDetailView; wardenNote?: string | null }) {
  const last = attemptsOf(task).at(-1);
  return (
    <section className="mt-4 rounded-lg border border-orange-200 bg-orange-50 p-5 text-[#161618] sm:p-6">
      <h3 className="flex items-center gap-2 text-lg font-bold">
        <RotateCcw className="h-5 w-5 text-orange-800" aria-hidden="true" />
        What needs attention
      </h3>
      <p className="mt-3 text-sm font-semibold">Why the student sent it back</p>
      <p className="mt-0.5 max-w-prose break-words">{task.reopen_reason}</p>
      {last ? (
        <div className="mt-4 grid gap-4 border-t border-orange-200 pt-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="min-w-0">
            <p className="text-sm font-semibold">Last repair, {formatDate(last.created_at)}</p>
            <p className="mt-0.5 max-w-prose break-words whitespace-pre-line">{last.remarks}</p>
          </div>
          {last.photo_url ? (
            <TicketPhoto url={last.photo_url} alt="Photo from the previous repair" />
          ) : null}
        </div>
      ) : null}
      {wardenNote ? (
        <p className="mt-4 border-t border-orange-200 pt-4 text-sm break-words">
          <span className="font-semibold">Warden&apos;s instructions: </span>
          {wardenNote}
        </p>
      ) : null}
    </section>
  );
}

export function TaskDetail({ id, userId }: { id: string; userId: string }) {
  const { store, task, now, error, reload } = useTaskDetail(userId, id);
  const { tasks, facts } = usePortal(userId);

  if (!task) {
    return (
      <div>
        <BackToList />
        <div className="mt-3">
          {error ? (
            <LoadError message={error} onRetry={() => void reload()} />
          ) : (
            <LoadingBlocks label="Loading task" />
          )}
        </div>
      </div>
    );
  }

  const hold = holdReason(task);
  const wardenNote = task.assignments.find((a) => a.is_active)?.notes;
  const workable = isWorkable(task);
  const nearby = workable ? nearbyText(task, (tasks ?? []).filter(isWorkable)) : null;
  const step = LIFECYCLE_STEPS.indexOf(task.status === "REOPENED" ? "ASSIGNED" : task.status) + 1;
  const action = {
    href: `/maintainer/tasks/${task.id}/update${
      hold || task.status !== "IN_PROGRESS" ? "?choose=progress" : ""
    }`,
    label: hold ? "Resume work" : task.status === "IN_PROGRESS" ? "Update task" : "Start work",
    icon: hold || task.status !== "IN_PROGRESS" ? Play : PenLine,
  };
  const details = [
    ["Type", task.category],
    ["Reported by", ANONYMISED_REPORTER_LABEL],
    ["Students affected", String(task.affected_count)],
    ["Reported", formatDate(task.created_at)],
    ["Due", task.due_at ? formatDate(task.due_at) : "No due date"],
  ];

  return (
    <div className={workable ? "pb-20 md:pb-0" : ""}>
      <BackToList />
      {error ? (
        <div className="mb-3">
          <LoadError
            message={`${error} This page may be out of date.`}
            onRetry={() => void reload()}
          />
        </div>
      ) : null}

      <section className="hl-rise mt-1 rounded-lg border border-[#253634] bg-[#142322] p-5 text-white sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-lg font-semibold tracking-tight text-white">
            {task.ticket_code}
          </span>
          <span className="rounded-md border border-white/20 bg-white/10 px-2 py-0.5 font-mono text-xs font-medium text-[#EBF1F0]">
            {task.block} · F{task.floor} · {task.room_number}
          </span>
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          {task.is_sensitive ? (
            <span className="inline-flex items-center gap-1 text-xs text-[#B7C2C0]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Private
            </span>
          ) : null}
        </div>
        <h2 className="mt-3 text-xl font-semibold tracking-tight break-words sm:text-2xl">{task.title}</h2>
        <p className="mt-1.5 inline-flex items-center gap-2 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-[#B7C2C0]">
          <span>Reporter:</span>
          <strong className="font-medium text-white">{ANONYMISED_REPORTER_LABEL}</strong>
        </p>
        <p className="mt-2 font-mono text-xs text-[#B7C2C0] [&_.font-semibold]:text-rose-200">
          <DueText task={task} facts={facts} now={now} />
        </p>
        <PlaceFacts task={task} />
        {nearby ? (
          <p className="mt-3 text-sm text-[#B7C2C0]">
            {nearby}{" "}
            <Link
              href={`/maintainer/tasks?view=location&block=${encodeURIComponent(task.block)}`}
              className="font-semibold text-white underline underline-offset-2"
            >
              See them
            </Link>
          </p>
        ) : null}
        {workable ? (
          <Link href={action.href} className={`${lightButton} mt-5 hidden! md:inline-flex!`}>
            <action.icon className="h-4 w-4" aria-hidden="true" />
            {action.label}
          </Link>
        ) : task.status === "AWAITING_VERIFICATION" ? (
          <p className="mt-5 max-w-xl rounded-md bg-white/8 p-4 text-sm text-[#B7C2C0]">
            The student is checking your work. Only the student can close it. If they send it back,
            it returns to your tasks.
          </p>
        ) : null}
      </section>

      {wasSentBack(task) ? <SentBack task={task} wardenNote={wardenNote} /> : null}
      {hold ? (
        <div className="mt-4 flex gap-3 rounded-lg bg-[#F0EFEA] p-5 text-[#161618]">
          <PauseCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="min-w-0 break-words whitespace-pre-line">
            <span className="block font-semibold">On hold</span>
            {hold}
          </p>
        </div>
      ) : null}
      {task.is_escalated && workable ? (
        <div className="mt-4 flex gap-3 rounded-lg border border-rose-200 bg-rose-50 p-5 text-rose-900">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p className="min-w-0 break-words">
            <span className="block font-semibold">Escalated by the warden</span>
            {task.escalation_reason ?? "No reason was given."}
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-4">
          <section className={cardClass}>
            <h3 className={headingClass}>What&apos;s wrong</h3>
            <p className="mt-2 max-w-prose leading-relaxed break-words whitespace-pre-line text-[#161618]">
              {task.description}
            </p>
            {wardenNote && !wasSentBack(task) ? (
              <div className="mt-4 flex gap-3 rounded-md bg-[#F0EFEA] p-4 text-sm text-[#161618]">
                <ClipboardList className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p className="min-w-0 break-words">
                  <span className="block font-semibold">Warden&apos;s instructions</span>
                  {wardenNote}
                </p>
              </div>
            ) : null}
          </section>
          <Evidence task={task} />
        </div>
        <section className={cardClass}>
          <h3 className={headingClass}>Details</h3>
          <dl className="mt-2 divide-y divide-[#F0EFEA] text-sm">
            {details.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#5C5C62]">{term}</dt>
                <dd className="min-w-0 text-right font-medium break-words text-[#161618]">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className={`${cardClass} mt-4`}>
        <h3 className={headingClass}>Progress and messages</h3>
        {step > 0 ? (
          <p className="mt-1 text-sm text-[#5C5C62] sm:hidden">
            Step {step} of {LIFECYCLE_STEPS.length}: {STATUS_LABELS[task.status]}
          </p>
        ) : null}
        <div className="mt-3">
          <LifecycleStepper status={task.status} />
        </div>
        {workable || task.status === "AWAITING_VERIFICATION" ? (
          <div className="mt-5 border-t border-[#F0EFEA] pt-2">
            <MessageBox
              complaintId={task.id}
              finished={!workable}
              onSent={(activity) => store.addMessage(task.id, activity)}
              onUnsure={() => void reload()}
            />
          </div>
        ) : null}
        <Timeline activity={task.activity} />
      </section>

      <Link
        href="/maintainer/tasks?view=location"
        className={`${textLink} mt-4 inline-flex min-h-11 items-center gap-1`}
      >
        See all your work by location
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Link>

      {workable ? (
        <div className="hl-thumb fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-[#E2E0DA] bg-white p-3 md:hidden">
          <Link href={action.href} className={`${primaryButton} min-h-12 w-full`}>
            <action.icon className="h-4 w-4" aria-hidden="true" />
            {action.label}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
