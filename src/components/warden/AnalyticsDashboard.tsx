"use client";

import { useEffect, useMemo, useState } from "react";
import type { AnalyticsSummary, ComplaintView } from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";

export function AnalyticsDashboard() {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [complaints, setComplaints] = useState<ComplaintView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const [analyticsResponse, complaintsResponse] = await Promise.all([
          fetch("/api/analytics"),
          fetch("/api/complaints"),
        ]);
        const [analyticsPayload, complaintsPayload] = await Promise.all([
          analyticsResponse.json(),
          complaintsResponse.json(),
        ]);
        if (!analyticsResponse.ok) throw new Error(analyticsPayload.error || "Failed to load analytics.");
        if (!complaintsResponse.ok) throw new Error(complaintsPayload.error || "Failed to load complaint trend.");
        if (cancelled) return;
        setAnalytics(analyticsPayload.analytics as AnalyticsSummary);
        setComplaints((complaintsPayload.complaints ?? []) as ComplaintView[]);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load analytics.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const trend = useMemo(() => {
    const now = new Date();
    const days = Array.from({ length: 14 }, (_, index) => {
      const date = new Date(now);
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (13 - index));
      return {
        key: date.toISOString().slice(0, 10),
        label: new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short" }).format(date),
        count: 0,
      };
    });
    for (const complaint of complaints) {
      const key = new Date(complaint.created_at).toISOString().slice(0, 10);
      const bucket = days.find((day) => day.key === key);
      if (bucket) bucket.count += 1;
    }
    return days;
  }, [complaints]);

  if (loading) {
    return <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">Loading analytics…</div>;
  }

  if (error || !analytics) {
    return (
      <EmptyState
        title="Unable to load analytics"
        description={error || "Analytics data is unavailable."}
        action={<button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white">Retry</button>}
      />
    );
  }

  const reopenRate = analytics.totals.total
    ? (analytics.totals.reopened / analytics.totals.total) * 100
    : 0;
  const resolutionRate = analytics.totals.total
    ? (analytics.totals.closed / analytics.totals.total) * 100
    : 0;
  const maxCategory = Math.max(...analytics.by_category.map((item) => item.count), 1);
  const maxTrend = Math.max(...trend.map((item) => item.count), 1);
  const ackHours = analytics.avg_acknowledgement_hours ?? null;

  const metrics = [
    { label: "Avg ack time", value: ackHours === null ? "—" : `${ackHours}h` },
    { label: "Avg resolution", value: analytics.avg_resolution_hours === null ? "—" : `${analytics.avg_resolution_hours}h` },
    { label: "Reopen rate", value: `${reopenRate.toFixed(1)}%` },
    { label: "Resolution rate", value: `${resolutionRate.toFixed(1)}%` },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white lg:grid-cols-4 lg:divide-y-0">
        {metrics.map((metric) => (
          <div key={metric.label} className="px-4 py-3.5 sm:px-5">
            <p className="text-[11px] font-medium text-[#5C5C62]">{metric.label}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#161618] tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-lg border border-[#E2E0DA] bg-white p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">By category</h2>
          {analytics.by_category.length === 0 ? (
            <p className="mt-4 text-xs text-[#5C5C62]">No category data.</p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {analytics.by_category.map((item, idx) => (
                <div key={item.category}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="font-medium text-[#161618]">{item.category}</span>
                    <span className="font-mono text-[#5C5C62]">{item.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-sm bg-[#F0EFEA]">
                    <div
                      className={`h-full rounded-sm ${idx === 0 ? "bg-[#1C4946]" : "bg-[#6E7D7B]"}`}
                      style={{ width: `${(item.count / maxCategory) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-[#E2E0DA] bg-white p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">14-day intake</h2>
          {complaints.length === 0 ? (
            <p className="mt-4 text-xs text-[#5C5C62]">No trend data.</p>
          ) : (
            <div className="mt-4 overflow-x-auto pb-4">
              <div className="flex h-48 min-w-[440px] items-end gap-2 pr-2">
                {trend.map((item) => (
                  <div key={item.key} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                    <span className="mb-1 font-mono text-[10px] text-[#5C5C62]">{item.count}</span>
                    <div
                      className={`w-full max-w-6 rounded-t-sm ${item.count > 0 ? "bg-[#1C4946]" : "bg-[#E2E0DA]"}`}
                      style={{ height: `${item.count === 0 ? 3 : (item.count / maxTrend) * 140}px` }}
                    />
                    <span className="mt-2 origin-top -rotate-45 font-mono text-[9px] whitespace-nowrap text-[#85848A]">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
        <div className="border-b border-[#E2E0DA] px-4 py-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">Maintainer workload</h2>
        </div>
        {analytics.maintainer_workload.length === 0 ? (
          <p className="px-4 py-5 text-xs text-[#5C5C62]">No active maintainers found.</p>
        ) : (
          <div className="divide-y divide-[#E2E0DA]">
            {analytics.maintainer_workload.map((m) => (
              <div key={m.maintainer_id} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#161618]">{m.full_name}</p>
                  <p className="text-xs text-[#85848A]">{m.department ?? "General"}</p>
                </div>
                <div className="flex shrink-0 gap-4 font-mono text-xs">
                  <span className="text-[#161618]">{m.active_count} active</span>
                  <span className="text-[#2F6A4F]">{m.closed_count} closed</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
