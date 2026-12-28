import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { getApiErrorMessage } from "@/lib/complaints";
import { ACTIVE_COMPLAINT_STATUSES } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { MaintainerSummary, UserRole } from "@/types/hostelloop";

export async function GET() {
  const auth = await requireApiUser(["WARDEN"]);
  if (auth.error) return auth.error;

  try {
    const supabase = getSupabaseAdmin();

    const [maintainersRes, activeTicketsRes] = await Promise.all([
      supabase
        .from("users")
        .select("id, email, full_name, role, block, floor, room_number, department")
        .eq("role", "MAINTAINER")
        .eq("is_active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("complaints")
        .select("current_assignee_id, status")
        .not("current_assignee_id", "is", null)
        .in("status", [...ACTIVE_COMPLAINT_STATUSES]),
    ]);

    if (maintainersRes.error) {
      return NextResponse.json(
        { error: maintainersRes.error.message },
        { status: 500 }
      );
    }

    if (activeTicketsRes.error) {
      return NextResponse.json(
        { error: activeTicketsRes.error.message },
        { status: 500 }
      );
    }

    const activeCountMap = new Map<string, number>();
    const awaitingCountMap = new Map<string, number>();

    for (const row of activeTicketsRes.data ?? []) {
      const assigneeId = row.current_assignee_id;
      if (!assigneeId) continue;
      activeCountMap.set(assigneeId, (activeCountMap.get(assigneeId) ?? 0) + 1);
      if (row.status === "AWAITING_VERIFICATION") {
        awaitingCountMap.set(
          assigneeId,
          (awaitingCountMap.get(assigneeId) ?? 0) + 1
        );
      }
    }

    const maintainers: MaintainerSummary[] = (maintainersRes.data ?? []).map(
      (m) => ({
        id: m.id,
        email: m.email,
        full_name: m.full_name,
        role: m.role as UserRole,
        block: m.block,
        floor: m.floor,
        room_number: m.room_number,
        department: m.department,
        active_ticket_count: activeCountMap.get(m.id) ?? 0,
        awaiting_verification_count: awaitingCountMap.get(m.id) ?? 0,
      })
    );

    return NextResponse.json({ maintainers });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to load maintainers.") },
      { status: 500 }
    );
  }
}
