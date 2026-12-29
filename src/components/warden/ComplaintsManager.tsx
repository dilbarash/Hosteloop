"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { COMPLAINT_CATEGORIES, PRIORITIES } from "@/lib/constants";
import type { ComplaintPriority, ComplaintStatus, ComplaintView } from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";

type Tab = "ALL" | "PENDING" | "IN_PROGRESS" | "AWAITING_VERIFICATION" | "OVERDUE" | "CLOSED" | "REOPENED" | "REJECTED";

const tabs: Array<{ key: Tab; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "AWAITING_VERIFICATION", label: "Awaiting verify" },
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
    <div className="space-y-4">
      {/* Compact Filter Strip */}
      <div className="space-y-3 rounded-lg border border-[#E2E0DA] bg-white p-3.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85848A]" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search code, title, room…"
              className="h-9 w-full rounded-md border border-[#E2E0DA] bg-[#F6F5F1]/60 pl-8 pr-3 text-sm text-[#161618] placeholder:text-[#85848A] outline-none focus:border-[#1C4946] focus:bg-white"
            />
          </label>
          <select
            value={priority}
            onChange={(event) => setPriority(event.target.value as ComplaintPriority | "")}
            className="h-9 rounded-md border border-[#E2E0DA] bg-white px-2.5 text-xs font-medium text-[#161618]"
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
            className="h-9 rounded-md border border-[#E2E0DA] bg-white px-2.5 text-xs font-medium text-[#161618]"
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {COMPLAINT_CATEGORIES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {tabs.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === item.key
                  ? "border-[#1C4946] bg-[#1C4946] text-white"
                  : "border-[#E2E0DA] bg-white text-[#5C5C62] hover:bg-[#F0EFEA]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">Loading queue…</div>
      ) : error ? (
        <EmptyState
          title="Unable to load queue"
          description={error}
          action={
            <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white">
              Retry
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No tickets match" description="Adjust search or filters." />
      ) : (
        <>
          {/* Hairline Operational Ledger (Desktop) */}
          <div className="hidden overflow-hidden rounded-lg border border-[#E2E0DA] bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="border-b border-[#E2E0DA] bg-[#F0EFEA] text-[10px] font-semibold uppercase tracking-wider text-[#5C5C62]">
                  <tr>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Ticket</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5 text-right">Aff.</th>
                    <th className="px-4 py-2.5 text-right">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0DA]">
                  {filtered.map((c) => (
                    <tr key={c.id} className="text-sm transition-colors hover:bg-[#F6F5F1]">
                      <td className="px-4 py-2.5 align-top">
                        <Link href={`/warden/complaints/${c.id}`} className="font-mono text-xs font-medium text-[#1C4946] hover:underline">
                          {c.ticket_code}
                        </Link>
                      </td>
                      <td className="max-w-[280px] px-4 py-2.5 align-top">
                        <Link href={`/warden/complaints/${c.id}`} className="block truncate font-medium text-[#161618] hover:text-[#1C4946]">
                          {c.title}
                        </Link>
                        <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                          {c.category} · {c.block} · F{c.floor} · {c.room_number}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 align-top"><StatusBadge status={c.status} /></td>
                      <td className="px-4 py-2.5 align-top"><PriorityBadge priority={c.priority} /></td>
                      <td className="px-4 py-2.5 text-right align-top font-mono text-xs text-[#161618]">
                        {c.affected_count}
                      </td>
                      <td className="px-4 py-2.5 text-right align-top font-mono text-[11px] text-[#5C5C62] whitespace-nowrap">
                        {c.due_at ? formatDate(c.due_at) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Stacked List */}
          <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white md:hidden">
            {filtered.map((c) => (
              <Link key={c.id} href={`/warden/complaints/${c.id}`} className="block px-4 py-3.5 transition-colors hover:bg-[#F6F5F1]">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-medium text-[#1C4946]">{c.ticket_code}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm font-medium text-[#161618]">{c.title}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-[#5C5C62]">{c.affected_count} aff.</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                </div>
                <p className="mt-2 font-mono text-[11px] text-[#85848A]">
                  {c.category} · {c.block} · F{c.floor} · {c.room_number} · {c.due_at ? formatDate(c.due_at) : "No due date"}
                </p>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
