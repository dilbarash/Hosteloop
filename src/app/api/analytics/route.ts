import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import { ACTIVE_COMPLAINT_STATUSES, ALL_STATUSES } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  AnalyticsSummary,
  ComplaintPriority,
  ComplaintStatus,
} from "@/types/hostelloop";

export async function GET() {
  const auth = await requireApiUser(["WARDEN"]);
  if (auth.error) return auth.error;

  try {
    const supabase = getSupabaseAdmin();

    const [complaintsRes, maintainersRes, ackRes] = await Promise.all([
      supabase
        .from("complaints")
        .select(
          "id, status, priority, category, block, is_escalated, current_assignee_id, due_at, created_at, closed_at"
        ),
      supabase
        .from("users")
        .select("id, full_name, department")
        .eq("role", "MAINTAINER")
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("complaint_activity")
        .select("complaint_id, created_at")
        .eq("action", "ACKNOWLEDGED")
        .order("created_at", { ascending: true }),
    ]);

    if (complaintsRes.error) {
      return NextResponse.json(
        { error: complaintsRes.error.message },
        { status: 500 }
      );
    }

    if (maintainersRes.error) {
      return NextResponse.json(
        { error: maintainersRes.error.message },
        { status: 500 }
      );
    }

    const complaints = complaintsRes.data ?? [];
    const maintainers = maintainersRes.data ?? [];
    const firstAckByComplaint = new Map<string, string>();
    for (const row of ackRes.data ?? []) {
      if (!firstAckByComplaint.has(row.complaint_id)) {
        firstAckByComplaint.set(row.complaint_id, row.created_at);
      }
    }
    const activeSet = new Set<string>(ACTIVE_COMPLAINT_STATUSES);
    const nowMs = Date.now();

    const by_status = Object.fromEntries(
      ALL_STATUSES.map((s) => [s, 0])
    ) as Record<ComplaintStatus, number>;

    const by_priority: Record<ComplaintPriority, number> = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
    };

    const categoryMap = new Map<string, number>();
    const blockMap = new Map<string, number>();
    const resolutionHours: number[] = [];
    const ackHours: number[] = [];

    const workloadMap = new Map<
      string,
      { active_count: number; closed_count: number }
    >();
    for (const m of maintainers) {
      workloadMap.set(m.id, { active_count: 0, closed_count: 0 });
    }

    let active = 0;
    let awaiting_verification = 0;
    let closed = 0;
    let rejected = 0;
    let escalated = 0;
    let reopened = 0;
    let overdue = 0;
    let high_priority_active = 0;

    for (const c of complaints) {
      const status = c.status as ComplaintStatus;
      const priority = c.priority as ComplaintPriority;

      by_status[status] = (by_status[status] ?? 0) + 1;
      by_priority[priority] = (by_priority[priority] ?? 0) + 1;
      categoryMap.set(c.category, (categoryMap.get(c.category) ?? 0) + 1);
      blockMap.set(c.block, (blockMap.get(c.block) ?? 0) + 1);

      const isActive = activeSet.has(status);
      const ackAt = firstAckByComplaint.get(c.id);
      if (ackAt && c.created_at) {
        const diffAckHours =
          (new Date(ackAt).getTime() - new Date(c.created_at).getTime()) /
          (1000 * 60 * 60);
        if (diffAckHours >= 0) {
          ackHours.push(diffAckHours);
        }
      }
      if (isActive) {
        active += 1;
        if (priority === "HIGH") high_priority_active += 1;
        if (c.due_at && new Date(c.due_at).getTime() < nowMs) {
          overdue += 1;
        }
      }

      if (status === "AWAITING_VERIFICATION") awaiting_verification += 1;
      if (status === "CLOSED") {
        closed += 1;
        if (c.closed_at && c.created_at) {
          const diffHours =
            (new Date(c.closed_at).getTime() - new Date(c.created_at).getTime()) /
            (1000 * 60 * 60);
          if (diffHours >= 0) {
            resolutionHours.push(diffHours);
          }
        }
      }
      if (status === "REJECTED") rejected += 1;
      if (status === "REOPENED") reopened += 1;
      if (c.is_escalated && isActive) escalated += 1;

      if (c.current_assignee_id) {
        const entry = workloadMap.get(c.current_assignee_id);
        if (entry) {
          if (isActive) entry.active_count += 1;
          if (status === "CLOSED") entry.closed_count += 1;
        }
      }
    }

    const avg_acknowledgement_hours =
      ackHours.length > 0
        ? Number(
            (ackHours.reduce((sum, h) => sum + h, 0) / ackHours.length).toFixed(1)
          )
        : null;

    const avg_resolution_hours =
      resolutionHours.length > 0
        ? Number(
            (
              resolutionHours.reduce((sum, h) => sum + h, 0) /
              resolutionHours.length
            ).toFixed(1)
          )
        : null;

    const analytics: AnalyticsSummary = {
      totals: {
        total: complaints.length,
        active,
        awaiting_verification,
        closed,
        rejected,
        escalated,
        reopened,
        overdue,
        high_priority_active,
      },
      by_status,
      by_category: Array.from(categoryMap.entries())
        .map(([category, count]) => ({ category, count }))
        .sort((a, b) => b.count - a.count),
      by_priority,
      by_block: Array.from(blockMap.entries())
        .map(([block, count]) => ({ block, count }))
        .sort((a, b) => a.block.localeCompare(b.block)),
      avg_acknowledgement_hours,
      avg_resolution_hours,
      maintainer_workload: maintainers.map((m) => ({
        maintainer_id: m.id,
        full_name: m.full_name,
        department: m.department,
        active_count: workloadMap.get(m.id)?.active_count ?? 0,
        closed_count: workloadMap.get(m.id)?.closed_count ?? 0,
      })),
    };

    return NextResponse.json({ analytics });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to compute analytics.") },
      { status: 500 }
    );
  }
}
