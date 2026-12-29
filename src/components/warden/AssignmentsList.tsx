"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
    return <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">Loading assignments...</div>;
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load assignments"
        description={error}
        action={<button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white">Try again</button>}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 overflow-x-auto rounded-xl border border-[#DCE4F0] bg-white p-2">
        {teams.map((value) => (
          <button key={value} type="button" onClick={() => setTeam(value)} className={`shrink-0 rounded-lg px-3 py-2 text-sm font-semibold ${team === value ? "bg-[#142B50] text-white" : "text-[#5B6B82] hover:bg-[#E8EEF8]"}`}>
            {value}
          </button>
        ))}
      </div>

      {assigned.length === 0 ? (
        <EmptyState title="No assignments" description={`There are no active ${team === "All" ? "" : `${team} `}assignments.`} />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#DCE4F0] bg-[#F8FAFD] text-xs uppercase text-[#5B6B82]">
                  <tr>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Team</th>
                    <th className="px-4 py-3">Maintainer</th>
                    <th className="px-4 py-3">Due date</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EEF8]">
                  {assigned.map((c) => {
                    const overdue = Boolean(c.due_at) && new Date(c.due_at as string).getTime() < nowMs;
                    return (
                      <tr key={c.id} className="text-sm">
                        <td className="px-4 py-3">
                          <Link href={`/warden/complaints/${c.id}`} className="font-semibold text-[#1D4E89]">{c.ticket_code}</Link>
                          <p className="mt-1 max-w-[280px] truncate text-xs text-[#5B6B82]">{c.title}</p>
                        </td>
                        <td className="px-4 py-3 text-[#24364F]">{teamForComplaint(c)}</td>
                        <td className="px-4 py-3 text-[#24364F]">{c.assignee_name ?? "Assigned maintainer"}</td>
                        <td className="px-4 py-3">
                          <span className={overdue ? "font-semibold text-rose-700" : "text-[#5B6B82]"}>{c.due_at ? formatDate(c.due_at) : "No due date"}</span>
                          {overdue && <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-700">Overdue</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/warden/complaints/${c.id}`} className="text-sm font-semibold text-[#1D4E89]">Reassign</Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {assigned.map((c) => {
              const overdue = Boolean(c.due_at) && new Date(c.due_at as string).getTime() < nowMs;
              return (
                <div key={c.id} className="rounded-xl border border-[#DCE4F0] bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link href={`/warden/complaints/${c.id}`} className="text-xs font-semibold text-[#1D4E89]">{c.ticket_code}</Link>
                      <p className="mt-1 text-sm font-semibold text-[#142B50]">{c.title}</p>
                    </div>
                    {overdue && <span className="shrink-0 rounded-full bg-rose-100 px-2 py-1 text-xs font-bold text-rose-700">Overdue</span>}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                    <div><dt className="text-[#7C8CA3]">Team</dt><dd className="mt-1 font-medium text-[#24364F]">{teamForComplaint(c)}</dd></div>
                    <div><dt className="text-[#7C8CA3]">Maintainer</dt><dd className="mt-1 font-medium text-[#24364F]">{c.assignee_name ?? "Assigned"}</dd></div>
                    <div><dt className="text-[#7C8CA3]">Due date</dt><dd className="mt-1 font-medium text-[#24364F]">{c.due_at ? formatDate(c.due_at) : "No due date"}</dd></div>
                  </dl>
                  <Link href={`/warden/complaints/${c.id}`} className="mt-4 block text-sm font-semibold text-[#1D4E89]">Reassign complaint</Link>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
