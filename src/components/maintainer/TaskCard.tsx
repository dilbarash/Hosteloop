import Link from "next/link";
import { ChevronRight, Clock, PauseCircle, RotateCcw, ShieldAlert } from "lucide-react";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ComplaintView } from "@/types/hostelloop";
import { stagger } from "./MotionStyles";
import { rememberList } from "./returnTo";
import { formatDate } from "./ui";
import {
  completion,
  currentFacts,
  dueText,
  isFinished,
  isLate,
  wasSentBack,
  type FactsById,
} from "./tasks";

export function DueText({
  task,
  facts,
  now,
}: {
  task: ComplaintView;
  facts: FactsById;
  now: number;
}) {
  if (isFinished(task)) {
    const { at, exact } = completion(task, facts);
    return (
      <>
        {exact ? "Completed" : "Updated"} {formatDate(at)}
      </>
    );
  }
  if (task.status === "REJECTED") return <>Rejected</>;
  return (
    <span className={isLate(task, now) ? "font-semibold text-[#8F3A3A]" : undefined}>
      {dueText(task, now)}
    </span>
  );
}

/** Short flags for things the status badge doesn't say. */
export function Flags({ task, facts }: { task: ComplaintView; facts: FactsById }) {
  const flags = [
    task.is_escalated && !isFinished(task) && { icon: ShieldAlert, text: "Escalated" },
    wasSentBack(task) && task.status !== "REOPENED" && { icon: RotateCcw, text: "Reopened before" },
    currentFacts(task, facts)?.hold && { icon: PauseCircle, text: "On hold" },
  ].filter((flag) => flag !== false && flag !== null && flag !== undefined && flag !== "");
  return flags.map(({ icon: Icon, text }) => (
    <span key={text} className="inline-flex items-center gap-1 rounded border border-[#E2E0DA] bg-[#F0EFEA] px-1.5 py-0.5 text-[10px] font-medium text-[#161618]">
      <Icon className="h-3 w-3" aria-hidden="true" />
      {text}
    </span>
  ));
}

export function TaskCard({
  task,
  facts,
  now,
  index = 0,
  compact = false,
  listName = "My tasks",
}: {
  task: ComplaintView;
  facts: FactsById;
  now: number;
  index?: number;
  compact?: boolean;
  listName?: string;
}) {
  const late = isLate(task, now);
  return (
    <li style={stagger(Math.min(index, 5))} className="hl-rise">
      <Link
        href={`/maintainer/tasks/${task.id}`}
        onClick={() => rememberList(listName)}
        className={`group flex items-center gap-3 rounded-lg border bg-white transition-colors hover:bg-[#F6F5F1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C4946] ${
          compact ? "px-3.5 py-2.5" : "px-4 py-3.5"
        } ${late ? "border-[#E3CCCC] border-l-2 border-l-[#8F3A3A]" : "border-[#E2E0DA]"}`}
      >
        <div className="min-w-0 flex-1">
          {/* Oversized field-worker ticket ID + block/room tag */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold tracking-tight text-[#161618]">
              {task.ticket_code}
            </span>
            <span className="rounded border border-[#E2E0DA] bg-[#F0EFEA] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#161618]">
              {task.block} · F{task.floor} · {task.room_number}
            </span>
            <span className="text-[11px] text-[#85848A]">{task.category}</span>
          </div>

          <p className="mt-1.5 font-semibold break-words text-[#161618]">{task.title}</p>

          <div className={`flex flex-wrap items-center gap-2 ${compact ? "mt-1.5" : "mt-2"}`}>
            <StatusBadge status={task.status} />
            {isFinished(task) ? null : <PriorityBadge priority={task.priority} />}
            <Flags task={task} facts={facts} />
            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#5C5C62]">
              <Clock className="h-3 w-3 shrink-0 text-[#85848A]" aria-hidden="true" />
              <DueText task={task} facts={facts} now={now} />
            </span>
          </div>
        </div>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-[#85848A] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
