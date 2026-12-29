"use client";

import { useId, useState } from "react";
import { ArrowRight, Building2 } from "lucide-react";
import Link from "next/link";
import type { ComplaintView } from "@/types/hostelloop";
import { TaskCard } from "./TaskCard";
import { byLocation, floorName, isLate, placeOf, type BlockGroup, type FactsById } from "./tasks";
import { rememberList } from "./returnTo";
import { textLink } from "./ui";

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WINDOWS = 5;

/** A block drawn as its busy floors. One lit window is one repair. */
function Building({ group, now }: { group: BlockGroup; now: number }) {
  return (
    <span className="block w-full" aria-hidden="true">
      <span className="mx-auto block h-1.5 w-10 rounded-t bg-[#7388A6]" />
      <span className="block space-y-1 rounded-t-lg bg-[#142B50] p-2">
        {group.floors.map(({ floor, tasks }) => (
          <span key={floor} className="flex items-center gap-1.5">
            <span className="w-5 text-left text-xs font-semibold text-blue-100">
              {floor === 0 ? "G" : floor < 0 ? `B${-floor}` : floor}
            </span>
            <span className="grid flex-1 grid-cols-5 gap-1">
              {Array.from({ length: WINDOWS }, (_, i) => {
                const task = tasks[i];
                if (i === WINDOWS - 1 && tasks.length > WINDOWS) {
                  const hidden = tasks.slice(i);
                  return (
                    <span
                      key={i}
                      className={`h-4 rounded-sm text-center text-[0.65rem] leading-4 font-bold text-[#142B50] ${
                        hidden.some((t) => isLate(t, now)) ? "bg-rose-400" : "bg-[#BFD7F5]"
                      }`}
                    >
                      +{hidden.length}
                    </span>
                  );
                }
                return (
                  <span
                    key={i}
                    className={`h-4 rounded-sm transition-colors ${
                      !task ? "bg-white/12" : isLate(task, now) ? "bg-rose-400" : "bg-[#BFD7F5]"
                    }`}
                  />
                );
              })}
            </span>
          </span>
        ))}
      </span>
      <span className="block h-1.5 rounded-b bg-[#1D4E89]" />
    </span>
  );
}

/**
 * Groups repairs by block and floor to cut repeat trips. It's a grouping, not a
 * route: HostelLoop has no distances or floor plans.
 */
export function LocationPlanner({
  tasks,
  facts,
  now,
  compact,
  listName,
  startBlock,
}: {
  /** In suggested order. */
  tasks: ComplaintView[];
  facts: FactsById;
  now: number;
  compact?: boolean;
  listName: string;
  startBlock?: string | null;
}) {
  const [picked, setPicked] = useState<string | null>(startBlock ?? null);
  const panelId = useId();
  const groups = byLocation(tasks, now);
  const top = tasks[0];
  const active = groups.find((g) => g.block === picked) ?? groups.find((g) => g.block === top?.block);
  if (!active || !top) return null;

  return (
    <div>
      <div role="group" aria-label="Choose a block" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        {groups.map((g) => (
          <button
            key={g.block}
            type="button"
            aria-pressed={g === active}
            aria-controls={panelId}
            onClick={() => setPicked(g.block)}
            className="flex flex-col justify-end rounded-2xl bg-white p-3 text-left ring-1 ring-[#DCE4F0] transition-shadow hover:ring-2 hover:ring-[#7388A6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89] aria-pressed:ring-2 aria-pressed:ring-[#142B50] sm:p-4"
          >
            <Building group={g} now={now} />
            <span className="mt-3 text-base font-bold text-[#142B50]">Block {g.block}</span>
            <span className="text-sm text-[#43536B]">
              {count(g.tasks.length, "repair")}, {count(g.floors.length, "floor")}
            </span>
            {g.late > 0 || g.high > 0 ? (
              <span className="mt-0.5 text-sm font-semibold text-rose-700">
                {[g.late > 0 && `${g.late} overdue`, g.high > 0 && `${g.high} high priority`]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            ) : null}
          </button>
        ))}
      </div>

      <p className="mt-3 text-sm text-[#43536B]">
        Each lit window is one repair. Red means overdue.
      </p>

      {top.block !== active.block ? (
        <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[#E8EEF8] px-4 py-3 text-sm text-[#142B50]">
          <span>
            Your most urgent repair is elsewhere: {top.title}, {placeOf(top)}.
          </span>
          <Link
            href={`/maintainer/tasks/${top.id}`}
            onClick={() => rememberList(listName)}
            className={`${textLink} inline-flex items-center gap-1`}
          >
            Open it
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </p>
      ) : null}

      <section id={panelId} key={active.block} aria-label={`Block ${active.block} repairs`} className="mt-5">
        <h3 className="flex items-center gap-2 text-lg font-bold text-[#142B50]">
          <Building2 className="h-5 w-5 text-[#1D4E89]" aria-hidden="true" />
          Block {active.block}, {count(active.tasks.length, "repair")}
        </h3>
        {active.floors.map(({ floor, tasks: onFloor }) => (
          <div key={floor} className="mt-4">
            <h4 className="text-sm font-semibold text-[#43536B]">
              {floorName(floor)}
              {onFloor.length > 1 ? `, ${onFloor.length} repairs in one stop` : ""}
            </h4>
            <ul className="mt-2 space-y-3">
              {onFloor.map((t, i) => (
                <TaskCard key={t.id} task={t} facts={facts} now={now} index={i} compact={compact} listName={listName} />
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}

/** "2 other assigned repairs are in this block, 1 on the same floor." */
export function nearbyText(task: ComplaintView, open: ComplaintView[]): string | null {
  const inBlock = open.filter((t) => t.id !== task.id && t.block === task.block);
  if (inBlock.length === 0) return null;
  const onFloor = inBlock.filter((t) => t.floor === task.floor).length;
  return `${count(inBlock.length, "other assigned repair is", "other assigned repairs are")} in this block${
    onFloor > 0 ? `, ${onFloor} on the same floor` : ""
  }.`;
}
