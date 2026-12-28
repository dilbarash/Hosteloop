import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import {
  getApiErrorMessage,
  isUuid,
  logComplaintActivity,
} from "@/lib/complaints";
import { ACTIVE_COMPLAINT_STATUSES } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { ComplaintStatus } from "@/types/hostelloop";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser(["HOSTELLER", "WARDEN"]);
  if (auth.error) return auth.error;
  const { user } = auth;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();

    const { data: complaint, error: fetchError } = await supabase
      .from("complaints")
      .select("id, status, affected_count, is_sensitive, reporter_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!complaint || complaint.is_sensitive) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }

    if (
      !(ACTIVE_COMPLAINT_STATUSES as readonly string[]).includes(complaint.status)
    ) {
      return NextResponse.json(
        { error: "Only active open complaints can be supported." },
        { status: 400 }
      );
    }

    if (complaint.reporter_id === user.id) {
      return NextResponse.json({
        already_supported: true,
        affected_count: complaint.affected_count,
        message: "You are already the reporter of this complaint.",
      });
    }

    const { error: insertError } = await supabase
      .from("complaint_supporters")
      .insert({
        complaint_id: id,
        user_id: user.id,
      });

    if (insertError) {
      if (insertError.code === "23505") {
        return NextResponse.json({
          already_supported: true,
          affected_count: complaint.affected_count,
        });
      }
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    // Increment affected_count via SQL RPC, falling back safely if RPC isn't present
    let newAffectedCount = complaint.affected_count + 1;
    const { data: rpcCount, error: rpcError } = await supabase.rpc(
      "increment_complaint_affected_count",
      { p_complaint_id: id }
    );

    if (!rpcError && typeof rpcCount === "number") {
      newAffectedCount = rpcCount;
    } else {
      const { data: fallbackUpdated } = await supabase
        .from("complaints")
        .update({ affected_count: newAffectedCount })
        .eq("id", id)
        .select("affected_count")
        .single();
      if (fallbackUpdated) {
        newAffectedCount = fallbackUpdated.affected_count;
      }
    }

    await logComplaintActivity({
      complaintId: id,
      actorId: user.id,
      actorRole: user.role,
      action: "SUPPORTED",
      fromStatus: complaint.status as ComplaintStatus,
      toStatus: complaint.status as ComplaintStatus,
      message: `Another resident reported having this issue too (affected count: ${newAffectedCount}).`,
    });

    return NextResponse.json({
      already_supported: false,
      affected_count: newAffectedCount,
    });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to record support for complaint.") },
      { status: 500 }
    );
  }
}
