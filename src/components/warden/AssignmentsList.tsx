"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ACTIVE_COMPLAINT_STATUSES } from "@/lib/constants";
import type { ComplaintView } from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";

type Team = "All" | "Plumbing" | "Electrical" | "Housekeeping" | "Mess" | "IT";

const teams: Team[] = ["All", "Plumbing", "Electrical", "Housekeeping", "Mess", "IT"];

function teamForComplaint(c: ComplaintView): Team {
  if (c.category === "Plumbing") return "Plumbing";
  if (c.category === "Electrical") return "Electrical";
  if (c.category === "Cleaning" || c.category === "Carpentry") return "Housekeeping";
  if (c.category === "Other") return "Mess";
  if (c.category === "Internet") return "IT";
  return "Housekeeping";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function AssignmentsList() {
  const [complaints, setComplaints] = useState<ComplaintView[]>([]);
  const [team, setTeam] = useState<Team>("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/complaints");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to load assignments.");
        if (!cancelled) {
          setComplaints(payload.complaints ?? []);
          setNowMs(Date.now());
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load assignments.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const assigned = useMemo(
    () =>
      complaints.filter(
        (c) =>
          c.current_assignee_id &&
          ACTIVE_COMPLAINT_STATUSES.includes(c.status) &&
          (team === "All" || teamForComplaint(c) === team)
      ),
    [complaints, team]
  );

  if (loading) {
    return <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">Loading assignments…</div>;
  }

  if (error) {
    return (
      <EmptyState
        title="Unable to load assignments"
        description={error}
        action={<button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white">Retry</button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-1.5 overflow-x-auto pb-0.5">
        {teams.map((value) => (
          <button
            key={value}
            type="button"
            onClick={() => setTeam(value)}
            className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              team === value
                ? "border-[#1C4946] bg-[#1C4946] text-white"
                : "border-[#E2E0DA] bg-white text-[#5C5C62] hover:bg-[#F0EFEA]"
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      {assigned.length === 0 ? (
        <EmptyState title="No active assignments" description={`No active ${team === "All" ? "" : `${team} `}assignments.`} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-lg border border-[#E2E0DA] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E2E0DA] bg-[#F0EFEA] text-[10px] font-semibold uppercase tracking-wider text-[#5C5C62]">
                  <tr>
                    <th className="px-4 py-2.5">Ticket</th>
                    <th className="px-4 py-2.5">Team</th>
                    <th className="px-4 py-2.5">Maintainer</th>
                    <th className="px-4 py-2.5">Due</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0DA]">
                  {assigned.map((c) => {
                    const overdue = Boolean(c.due_at) && new Date(c.due_at as string).getTime() < nowMs;
                    return (
                      <tr key={c.id} className="text-sm transition-colors hover:bg-[#F6F5F1]">
                        <td className="px-4 py-2.5">
                          <Link href={`/warden/complaints/${c.id}`} className="font-mono text-xs font-medium text-[#1C4946] hover:underline">
                            {c.ticket_code}
                          </Link>
                          <p className="mt-0.5 max-w-[280px] truncate text-xs text-[#5C5C62]">{c.title}</p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-[#161618]">{teamForComplaint(c)}</td>
                        <td className="px-4 py-2.5 text-xs font-medium text-[#161618]">{c.assignee_name ?? "Assigned"}</td>
                        <td className="px-4 py-2.5">
                          <span className={`font-mono text-[11px] ${overdue ? "font-semibold text-[#8F3A3A]" : "text-[#5C5C62]"}`}>
                            {c.due_at ? formatDate(c.due_at) : "—"}
                          </span>
                          {overdue && <span className="ml-2 rounded border border-[#E3CCCC] bg-[#F7EDED] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#722C2C]">Overdue</span>}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <Link href={`/warden/complaints/${c.id}`} className="text-xs font-medium text-[#1C4946] hover:underline">Reassign</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white md:hidden">
            {assigned.map((c) => {
              const overdue = Boolean(c.due_at) && new Date(c.due_at as string).getTime() < nowMs;
              return (
                <div key={c.id} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/warden/complaints/${c.id}`} className="font-mono text-xs font-medium text-[#1C4946]">{c.ticket_code}</Link>
                      <p className="mt-0.5 text-sm font-medium text-[#161618]">{c.title}</p>
                    </div>
                    {overdue && <span className="shrink-0 rounded border border-[#E3CCCC] bg-[#F7EDED] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#722C2C]">Overdue</span>}
                  </div>
                  <p className="mt-2 font-mono text-[11px] text-[#85848A]">
                    {teamForComplaint(c)} · {c.assignee_name ?? "Assigned"} · {c.due_at ? formatDate(c.due_at) : "No due date"}
                  </p>
                  <Link href={`/warden/complaints/${c.id}`} className="mt-2 inline-block text-xs font-medium text-[#1C4946] hover:underline">Reassign</Link>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
