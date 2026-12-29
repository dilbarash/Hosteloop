"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACTIVE_COMPLAINT_STATUSES } from "@/lib/constants";
import type {
  ActivityView,
  ComplaintDetailView,
  ComplaintView,
} from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";

function isOverdue(c: ComplaintView, nowMs: number) {
  return (
    ACTIVE_COMPLAINT_STATUSES.includes(c.status) &&
    Boolean(c.due_at) &&
    new Date(c.due_at as string).getTime() < nowMs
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
  const [nowMs, setNowMs] = useState(() => Date.now());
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
        setNowMs(Date.now());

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
      <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">
        Loading overview…
      </div>
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Unable to load overview"
        description={error}
        action={
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153835]"
          >
            Retry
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
  const overdue = complaints.filter((c) => isOverdue(c, nowMs));
  const urgent = [...complaints]
    .filter((c) => c.priority === "HIGH" || isOverdue(c, nowMs))
    .sort(
      (a, b) =>
        Number(isOverdue(b, nowMs)) - Number(isOverdue(a, nowMs)) ||
        +new Date(b.updated_at) - +new Date(a.updated_at)
    )
    .slice(0, 6);
  const recent = [...complaints]
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .slice(0, 6);

  const kpis = [
    { label: "Total", value: complaints.length },
    { label: "Pending", value: pending },
    { label: "In progress", value: inProgress },
    { label: "Closed", value: closed },
    { label: "Overdue", value: overdue.length, alert: overdue.length > 0 },
  ];

  return (
    <div className="space-y-5">
      {/* Plain Typographic KPI Strip */}
      <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white lg:grid-cols-5 lg:divide-y-0">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="px-4 py-3.5 sm:px-5">
            <p className="text-[11px] font-medium text-[#5C5C62]">{kpi.label}</p>
            <p
              className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                kpi.alert ? "text-[#8F3A3A]" : "text-[#161618]"
              }`}
            >
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E0DA] px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">
              Urgent &amp; overdue
            </h2>
            <Link
              href="/warden/complaints"
              className="text-xs font-medium text-[#1C4946] hover:underline"
            >
              Open queue
            </Link>
          </div>
          {urgent.length === 0 ? (
            <div className="p-4">
              <EmptyState title="Queue clear" description="No high-priority or overdue active tickets." />
            </div>
          ) : (
            <div className="divide-y divide-[#E2E0DA]">
              {urgent.map((c) => (
                <Link
                  key={c.id}
                  href={`/warden/complaints/${c.id}`}
                  className="flex items-start justify-between gap-3 px-4 py-3 transition-colors hover:bg-[#F6F5F1]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#161618]">{c.title}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                      {c.ticket_code} · {c.category} · {c.block} · F{c.floor}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <PriorityBadge priority={c.priority} />
                    {isOverdue(c, nowMs) && (
                      <span className="font-mono text-[10px] font-medium text-[#8F3A3A]">
                        Overdue
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
          <div className="border-b border-[#E2E0DA] px-4 py-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">
              Recent activity
            </h2>
          </div>
          {activity.length === 0 ? (
            <p className="px-4 py-5 text-xs text-[#5C5C62]">No activity yet.</p>
          ) : (
            <div className="max-h-[320px] divide-y divide-[#E2E0DA] overflow-y-auto">
              {activity.map((item) => (
                <div key={item.id} className="px-4 py-2.5">
                  <p className="text-xs leading-5 text-[#161618]">{item.message}</p>
                  <p className="mt-0.5 font-mono text-[10px] text-[#85848A]">
                    {item.actor_name} · {formatDate(item.created_at)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
        <div className="border-b border-[#E2E0DA] px-4 py-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">
            Recent tickets
          </h2>
        </div>
        {recent.length === 0 ? (
          <div className="p-4">
            <EmptyState title="No complaints" description="Submitted tickets will appear here." />
          </div>
        ) : (
          <div className="divide-y divide-[#E2E0DA]">
            {recent.map((c) => (
              <Link
                key={c.id}
                href={`/warden/complaints/${c.id}`}
                className="flex flex-col gap-2 px-4 py-3 transition-colors hover:bg-[#F6F5F1] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#161618]">{c.title}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                    {c.ticket_code} · {formatDate(c.created_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <StatusBadge status={c.status} />
                  <PriorityBadge priority={c.priority} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
