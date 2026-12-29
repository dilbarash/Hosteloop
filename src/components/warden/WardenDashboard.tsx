"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Clock3, Inbox, RefreshCw } from "lucide-react";
import { ACTIVE_COMPLAINT_STATUSES, STATUS_LABELS } from "@/lib/constants";
import type {
  ActivityView,
  ComplaintDetailView,
  ComplaintView,
} from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";

function isOverdue(c: ComplaintView) {
  return (
    ACTIVE_COMPLAINT_STATUSES.includes(c.status) &&
    Boolean(c.due_at) &&
    new Date(c.due_at as string).getTime() < Date.now()
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function WardenDashboard() {
  const [complaints, setComplaints] = useState<ComplaintView[]>([]);
  const [activity, setActivity] = useState<ActivityView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/complaints");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to load complaints.");
        const rows = (payload.complaints ?? []) as ComplaintView[];
        if (cancelled) return;
        setComplaints(rows);

        const recent = [...rows]
          .sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
          .slice(0, 5);
        const details = await Promise.all(
          recent.map(async (row) => {
            const detailResponse = await fetch(`/api/complaints/${row.id}`);
            const detailPayload = await detailResponse.json();
            if (!detailResponse.ok) return null;
            return detailPayload.complaint as ComplaintDetailView;
          })
        );
        if (cancelled) return;
        setActivity(
          details
            .filter((detail): detail is ComplaintDetailView => Boolean(detail))
            .flatMap((detail) => detail.activity)
            .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
            .slice(0, 8)
        );
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">
        Loading warden dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load dashboard"
        description={error}
        action={
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white"
          >
            Try again
          </button>
        }
      />
    );
  }

  const pending = complaints.filter((c) =>
    ["SUBMITTED", "ACKNOWLEDGED", "REOPENED"].includes(c.status)
  ).length;
  const inProgress = complaints.filter((c) => c.status === "IN_PROGRESS").length;
  const closed = complaints.filter((c) => c.status === "CLOSED").length;
  const overdue = complaints.filter(isOverdue);
  const urgent = [...complaints]
    .filter((c) => c.priority === "HIGH" || isOverdue(c))
    .sort(
      (a, b) =>
        Number(isOverdue(b)) - Number(isOverdue(a)) ||
        +new Date(b.updated_at) - +new Date(a.updated_at)
    )
    .slice(0, 6);
  const recent = [...complaints]
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .slice(0, 6);

  const kpis = [
    { label: "Total", value: complaints.length, icon: Inbox },
    { label: "Pending Action", value: pending, icon: Clock3 },
    { label: "In Progress", value: inProgress, icon: RefreshCw },
    { label: "Closed", value: closed, icon: Inbox },
    { label: "Overdue", value: overdue.length, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-[#DCE4F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5B6B82]">{kpi.label}</p>
              <kpi.icon className="h-4 w-4 text-[#1D4E89]" />
            </div>
            <p className="mt-2 text-2xl font-bold text-[#142B50]">{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="rounded-2xl border border-[#DCE4F0] bg-white">
          <div className="border-b border-[#E8EEF8] px-4 py-4">
            <h2 className="font-semibold text-[#142B50]">Urgent / Overdue</h2>
          </div>
          {urgent.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No urgent complaints" description="There are no high-priority or overdue active tickets." />
            </div>
          ) : (
            <div className="divide-y divide-[#E8EEF8]">
              {urgent.map((c) => (
                <Link
                  key={c.id}
                  href={`/warden/complaints/${c.id}`}
                  className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-[#F8FAFD]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#142B50]">{c.title}</p>
                    <p className="mt-1 text-xs text-[#5B6B82]">{c.ticket_code} • {c.category}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <PriorityBadge priority={c.priority} />
                    {isOverdue(c) && <span className="text-xs font-semibold text-rose-700">Overdue</span>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#DCE4F0] bg-white">
          <div className="border-b border-[#E8EEF8] px-4 py-4">
            <h2 className="font-semibold text-[#142B50]">Recent Activity</h2>
          </div>
          {activity.length === 0 ? (
            <div className="p-4 text-sm text-[#5B6B82]">No complaint activity yet.</div>
          ) : (
            <div className="max-h-[340px] divide-y divide-[#E8EEF8] overflow-y-auto">
              {activity.map((item) => (
                <div key={item.id} className="px-4 py-3">
                  <p className="text-sm text-[#142B50]">{item.message}</p>
                  <p className="mt-1 text-xs text-[#5B6B82]">
                    {item.actor_name} • {formatDate(item.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-[#DCE4F0] bg-white">
        <div className="border-b border-[#E8EEF8] px-4 py-4">
          <h2 className="font-semibold text-[#142B50]">Recent Complaints</h2>
        </div>
        {recent.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No complaints" description="Complaints submitted by hostellers will appear here." />
          </div>
        ) : (
          <div className="divide-y divide-[#E8EEF8]">
            {recent.map((c) => (
              <Link
                key={c.id}
                href={`/warden/complaints/${c.id}`}
                className="grid gap-2 px-4 py-3 hover:bg-[#F8FAFD] sm:grid-cols-[1fr_auto_auto]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#142B50]">{c.title}</p>
                  <p className="mt-1 text-xs text-[#5B6B82]">{c.ticket_code} • {formatDate(c.created_at)}</p>
                </div>
                <StatusBadge status={c.status} />
                <PriorityBadge priority={c.priority} />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
