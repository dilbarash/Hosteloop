"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Search } from "lucide-react";
import { COMPLAINT_CATEGORIES, PRIORITIES } from "@/lib/constants";
import type { ComplaintPriority, ComplaintStatus, ComplaintView } from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";

type Tab = "ALL" | "PENDING" | "IN_PROGRESS" | "AWAITING_VERIFICATION" | "OVERDUE" | "CLOSED" | "REOPENED" | "REJECTED";

const tabs: Array<{ key: Tab; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "AWAITING_VERIFICATION", label: "Awaiting Verification" },
  { key: "OVERDUE", label: "Overdue" },
  { key: "CLOSED", label: "Closed" },
  { key: "REOPENED", label: "Reopened" },
  { key: "REJECTED", label: "Rejected" },
];

const activeStatuses: ComplaintStatus[] = [
  "SUBMITTED",
  "ACKNOWLEDGED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_VERIFICATION",
  "REOPENED",
];

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function ComplaintsManager() {
  const [complaints, setComplaints] = useState<ComplaintView[]>([]);
  const [tab, setTab] = useState<Tab>("ALL");
  const [search, setSearch] = useState("");
  const [priority, setPriority] = useState<ComplaintPriority | "">("");
  const [category, setCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      const params = new URLSearchParams();
      if (priority) params.set("priority", priority);
      if (category) params.set("category", category);
      if (search.trim()) params.set("search", search.trim());
      try {
        const response = await fetch(`/api/complaints?${params.toString()}`);
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to load complaints.");
        if (!cancelled) {
          setComplaints(payload.complaints ?? []);
          setNowMs(Date.now());
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load complaints.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    const timeout = window.setTimeout(() => void load(), 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [search, priority, category, reloadKey]);

  const filtered = useMemo(() => {
    return complaints.filter((c) => {
      if (tab === "PENDING") return ["SUBMITTED", "ACKNOWLEDGED"].includes(c.status);
      if (tab === "IN_PROGRESS") return c.status === "IN_PROGRESS";
      if (tab === "AWAITING_VERIFICATION") return c.status === "AWAITING_VERIFICATION";
      if (tab === "OVERDUE") {
        return activeStatuses.includes(c.status) && c.due_at && new Date(c.due_at).getTime() < nowMs;
      }
      if (tab === "CLOSED") return c.status === "CLOSED";
      if (tab === "REOPENED") return c.status === "REOPENED";
      if (tab === "REJECTED") return c.status === "REJECTED";
      return true;
    });
  }, [complaints, tab, nowMs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8CA3]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ticket, title or room"
              className="h-10 w-full rounded-lg border border-[#C7D5E8] pl-9 pr-3 text-sm text-[#142B50] outline-none focus:border-[#1D4E89]"
            />
          </label>
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value as ComplaintPriority | "")}
            className="h-10 rounded-lg border border-[#C7D5E8] bg-white px-3 text-sm text-[#142B50]"
            aria-label="Filter by priority"
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="h-10 rounded-lg border border-[#C7D5E8] bg-white px-3 text-sm text-[#142B50]"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {COMPLAINT_CATEGORIES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${
                tab === item.key
                  ? "bg-[#142B50] text-white"
                  : "border border-[#DCE4F0] bg-white text-[#5B6B82]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">Loading complaints...</div>
      ) : error ? (
        <EmptyState
          icon={AlertTriangle}
          title="Unable to load complaints"
          description={error}
          action={
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white">
              Try again
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No complaints found" description="Try changing the search or filters." />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-[#DCE4F0] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#DCE4F0] bg-[#F8FAFD] text-xs uppercase text-[#5B6B82]">
                  <tr>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Complaint</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Affected</th>
                    <th className="px-4 py-3">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8EEF8]">
                  {filtered.map((c) => (
                    <tr key={c.id} className="text-sm hover:bg-[#F8FAFD]">
                      <td className="px-4 py-3">
                        <Link href={`/warden/complaints/${c.id}`} className="font-semibold text-[#1D4E89]">{c.ticket_code}</Link>
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <p className="truncate font-medium text-[#142B50]">{c.title}</p>
                        <p className="mt-1 text-xs text-[#5B6B82]">{c.category} • {c.block}-{c.floor}-{c.room_number}</p>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-3"><PriorityBadge priority={c.priority} /></td>
                      <td className="px-4 py-3">
                        {c.affected_count > 1 ? (
                          <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">{c.affected_count}</span>
                        ) : <span className="text-[#5B6B82]">{c.affected_count}</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#5B6B82]">{c.due_at ? formatDate(c.due_at) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="space-y-3 md:hidden">
            {filtered.map((c) => (
              <Link key={c.id} href={`/warden/complaints/${c.id}`} className="block rounded-xl border border-[#DCE4F0] bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#1D4E89]">{c.ticket_code}</p>
                    <p className="mt-1 line-clamp-2 text-sm font-semibold text-[#142B50]">{c.title}</p>
                  </div>
                  {c.affected_count > 1 && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">{c.affected_count} affected</span>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                </div>
                <p className="mt-3 text-xs text-[#5B6B82]">{c.category} • {c.block}-{c.floor}-{c.room_number} • {c.due_at ? formatDate(c.due_at) : "No due date"}</p>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
