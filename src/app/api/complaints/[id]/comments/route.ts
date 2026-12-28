import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { getApiErrorMessage, isUuid } from "@/lib/complaints";
import { ANONYMISED_REPORTER_LABEL } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { ActivityView, ComplaintStatus } from "@/types/hostelloop";

const commentSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(1500, "Comment must be 1500 characters or fewer."),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = commentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid comment payload." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseAdmin();
    const { data: complaint, error: fetchError } = await supabase
      .from("complaints")
      .select("id, status, reporter_id, current_assignee_id")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!complaint) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }

    const isAllowed =
      user.role === "WARDEN" ||
      (user.role === "HOSTELLER" && complaint.reporter_id === user.id) ||
      (user.role === "MAINTAINER" && complaint.current_assignee_id === user.id);

    if (!isAllowed) {
      return NextResponse.json(
        { error: "You do not have permission to comment on this complaint." },
        { status: 403 }
      );
    }

    const { data: inserted, error: insertError } = await supabase
      .from("complaint_activity")
      .insert({
        complaint_id: id,
        actor_id: user.id,
        actor_role: user.role,
        action: "COMMENTED",
        from_status: complaint.status as ComplaintStatus,
        to_status: complaint.status as ComplaintStatus,
        message: parsed.data.message,
        metadata: {},
      })
      .select("*")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to post comment." },
        { status: 500 }
      );
    }

    const activity: ActivityView = {
      id: inserted.id,
      complaint_id: inserted.complaint_id,
      actor_id: inserted.actor_id,
      actor_name:
        user.role === "MAINTAINER" ? user.full_name : user.full_name || ANONYMISED_REPORTER_LABEL,
      actor_role: user.role,
      action: inserted.action,
      from_status: inserted.from_status as ComplaintStatus | null,
      to_status: inserted.to_status as ComplaintStatus | null,
      message: inserted.message,
      metadata: (inserted.metadata ?? {}) as Record<string, unknown>,
      created_at: inserted.created_at,
    };

    return NextResponse.json({ activity }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to post comment.") },
      { status: 500 }
    );
  }
}
