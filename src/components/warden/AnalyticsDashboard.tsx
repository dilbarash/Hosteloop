"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
    return <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">Loading analytics...</div>;
  }

  if (error || !analytics) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load analytics"
        description={error || "Analytics data is unavailable."}
        action={<button type="button" onClick={() => setReloadKey((key) => key + 1)} className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white">Try again</button>}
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
    { label: "Avg acknowledgement time", value: ackHours === null ? "No data" : `${ackHours} hrs` },
    { label: "Avg resolution time", value: analytics.avg_resolution_hours === null ? "No data" : `${analytics.avg_resolution_hours} hrs` },
    { label: "Reopen rate", value: `${reopenRate.toFixed(1)}%` },
    { label: "Resolution rate", value: `${resolutionRate.toFixed(1)}%` },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-xl border border-[#DCE4F0] bg-white p-4">
            <p className="text-xs font-medium text-[#5B6B82]">{metric.label}</p>
            <p className="mt-2 text-xl font-bold text-[#142B50]">{metric.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
          <h2 className="font-semibold text-[#142B50]">Recurring categories</h2>
          {analytics.by_category.length === 0 ? (
            <p className="mt-4 text-sm text-[#5B6B82]">No category data.</p>
          ) : (
            <div className="mt-5 space-y-4">
              {analytics.by_category.map((item) => (
                <div key={item.category}>
                  <div className="mb-1 flex justify-between text-xs text-[#5B6B82]">
                    <span>{item.category}</span>
                    <span className="font-semibold">{item.count}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#E8EEF8]">
                    <div className="h-full rounded-full bg-[#1D4E89]" style={{ width: `${(item.count / maxCategory) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
          <h2 className="font-semibold text-[#142B50]">Complaint trend — 14 days</h2>
          {complaints.length === 0 ? (
            <p className="mt-4 text-sm text-[#5B6B82]">No complaint trend data.</p>
          ) : (
            <div className="mt-5 overflow-x-auto pb-4">
              <div className="flex h-52 min-w-[440px] items-end gap-2 pr-2">
                {trend.map((item) => (
                  <div key={item.key} className="flex min-w-0 flex-1 flex-col items-center justify-end">
                    <span className="mb-1 text-[10px] font-semibold text-[#5B6B82]">{item.count}</span>
                    <div className="w-full max-w-7 rounded-t bg-[#1D4E89]" style={{ height: `${item.count === 0 ? 4 : (item.count / maxTrend) * 150}px` }} />
                    <span className="mt-2 origin-top -rotate-45 text-[9px] whitespace-nowrap text-[#7C8CA3]">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Maintainer Workload Breakdown */}
      <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
        <h2 className="font-semibold text-[#142B50]">Maintainer workload</h2>
        {analytics.maintainer_workload.length === 0 ? (
          <p className="mt-3 text-sm text-[#5B6B82]">No active maintainers found.</p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {analytics.maintainer_workload.map((m) => (
              <div key={m.maintainer_id} className="rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-3.5">
                <p className="font-semibold text-[#142B50]">{m.full_name}</p>
                <p className="text-xs text-[#5B6B82]">{m.department ?? "General"}</p>
                <div className="mt-3 flex gap-4 text-xs">
                  <span className="font-semibold text-[#1D4E89]">{m.active_count} active</span>
                  <span className="font-semibold text-emerald-700">{m.closed_count} closed</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
