import Link from "next/link";
import { ChevronRight, Clock, MapPin, PauseCircle, RotateCcw, ShieldAlert } from "lucide-react";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ComplaintView } from "@/types/hostelloop";
import { stagger } from "./MotionStyles";
import { CATEGORY_ICONS } from "./icons";
import { rememberList } from "./returnTo";
import { formatDate } from "./ui";
import {
  completion,
  currentFacts,
  dueText,
  isFinished,
  isLate,
  placeOf,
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
        {exact ? "Completed" : "Last changed"} {formatDate(at)}
      </>
    );
  }
  if (task.status === "REJECTED") return <>Rejected by the warden</>;
  return (
    <span className={isLate(task, now) ? "font-semibold text-rose-700" : undefined}>
      {dueText(task, now)}
    </span>
  );
}

/** Short flags for things the status badge doesn't say. */
export function Flags({ task, facts }: { task: ComplaintView; facts: FactsById }) {
  const flags = [
    task.is_escalated && !isFinished(task) && { icon: ShieldAlert, text: "Escalated" },
    wasSentBack(task) && task.status !== "REOPENED" && { icon: RotateCcw, text: "Sent back before" },
    currentFacts(task, facts)?.hold && { icon: PauseCircle, text: "On hold" },
  ].filter((flag) => flag !== false && flag !== null && flag !== undefined && flag !== "");
  return flags.map(({ icon: Icon, text }) => (
    <span key={text} className="inline-flex items-center gap-1 text-xs font-semibold text-[#142B50]">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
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
  const Icon = CATEGORY_ICONS[task.category];
  return (
    <li style={stagger(Math.min(index, 5))} className="hl-rise">
      <Link
        href={`/maintainer/tasks/${task.id}`}
        onClick={() => rememberList(listName)}
        className={`group flex items-start gap-3.5 rounded-2xl bg-white ring-1 transition-shadow hover:ring-2 hover:ring-[#1D4E89] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89] ${
          compact ? "px-4 py-3" : "p-4 sm:p-5"
        } ${isLate(task, now) ? "ring-rose-300" : "ring-[#DCE4F0]"}`}
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#1D4E89]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold break-words text-[#142B50]">{task.title}</span>
          <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#43536B]">
            <span className="flex items-start gap-1.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {placeOf(task)}
            </span>
            <span className="flex items-start gap-1.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <DueText task={task} facts={facts} now={now} />
              </span>
            </span>
          </span>
          <span className={`flex flex-wrap items-center gap-2 ${compact ? "mt-2" : "mt-3"}`}>
            <StatusBadge status={task.status} />
            {isFinished(task) ? null : <PriorityBadge priority={task.priority} />}
            <Flags task={task} facts={facts} />
            {compact ? null : <span className="text-xs text-[#5B6B82]">{task.ticket_code}</span>}
          </span>
        </span>
        <ChevronRight
          className="mt-3 h-5 w-5 shrink-0 text-[#5B6B82] transition-transform group-hover:translate-x-1 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}
