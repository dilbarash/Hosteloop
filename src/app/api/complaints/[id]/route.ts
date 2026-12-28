import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import {
  fetchUserMap,
  getApiErrorMessage,
  isUuid,
  logComplaintActivity,
  mapComplaintForRole,
} from "@/lib/complaints";
import {
  ANONYMISED_REPORTER_LABEL,
  PRIORITIES,
} from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  ActivityView,
  AssignmentView,
  ComplaintDetailView,
  ComplaintPriority,
  ComplaintRow,
  ComplaintStatus,
  TaskUpdateView,
  UserRole,
} from "@/types/hostelloop";

const patchComplaintSchema = z.object({
  version: z.number().int().min(1, "version is required for optimistic locking."),
  action: z
    .enum([
      "ACKNOWLEDGE",
      "UPDATE_PRIORITY",
      "ASSIGN",
      "REASSIGN",
      "ESCALATE",
      "REJECT",
      "FORCE_CLOSE",
      "START_WORK",
      "MARK_AWAITING_VERIFICATION",
      "VERIFY_CLOSE",
      "REOPEN",
    ])
    .optional(),
  status: z
    .enum([
      "SUBMITTED",
      "ACKNOWLEDGED",
      "ASSIGNED",
      "IN_PROGRESS",
      "AWAITING_VERIFICATION",
      "CLOSED",
      "REOPENED",
      "REJECTED",
    ])
    .optional(),
  priority: z.enum(PRIORITIES as [string, ...string[]]).optional(),
  maintainer_id: z.string().uuid().optional().nullable(),
  due_at: z.string().datetime({ offset: true }).optional().nullable().or(z.literal("")),
  remarks: z.string().trim().max(1500).optional(),
  reason: z.string().trim().max(1500).optional(),
  notes: z.string().trim().max(1000).optional(),
  photo_url: z
    .string()
    .trim()
    .url()
    .refine(
      (val) => val.startsWith("https://") || val.startsWith("http://"),
      "photo_url must use http or https."
    )
    .optional()
    .nullable()
    .or(z.literal("")),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

async function buildComplaintDetail(
  row: ComplaintRow,
  viewerRole: UserRole,
  viewerUserId: string
): Promise<ComplaintDetailView> {
  const supabase = getSupabaseAdmin();

  const [assignmentsRes, updatesRes, activityRes, supportRes] = await Promise.all([
    supabase
      .from("assignments")
      .select("*")
      .eq("complaint_id", row.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("task_updates")
      .select("*")
      .eq("complaint_id", row.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("complaint_activity")
      .select("*")
      .eq("complaint_id", row.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("complaint_supporters")
      .select("id")
      .eq("complaint_id", row.id)
      .eq("user_id", viewerUserId)
      .maybeSingle(),
  ]);

  const assignmentRows = assignmentsRes.data ?? [];
  const updateRows = updatesRes.data ?? [];
  const activityRows = activityRes.data ?? [];

  const allUserIds = [
    row.reporter_id,
    row.current_assignee_id,
    ...assignmentRows.flatMap((a) => [a.maintainer_id, a.assigned_by]),
    ...updateRows.map((u) => u.author_id),
    ...activityRows.map((a) => a.actor_id),
  ];
  const userMap = await fetchUserMap(allUserIds);

  const base = mapComplaintForRole(row, viewerRole, userMap, {
    hasSupported: viewerRole === "MAINTAINER" ? undefined : Boolean(supportRes.data),
    viewerUserId,
  });

  const assignments: AssignmentView[] = assignmentRows.map((a) => {
    const maintainer = userMap.get(a.maintainer_id);
    const assigner = userMap.get(a.assigned_by);
    return {
      id: a.id,
      complaint_id: a.complaint_id,
      maintainer_id: a.maintainer_id,
      maintainer_name: maintainer?.full_name ?? "Maintainer",
      maintainer_department: maintainer?.department ?? null,
      assigned_by: a.assigned_by,
      assigned_by_name: assigner?.full_name ?? null,
      due_at: a.due_at,
      notes: a.notes,
      is_active: a.is_active,
      created_at: a.created_at,
    };
  });

  const task_updates: TaskUpdateView[] = updateRows.map((u) => {
    const author = userMap.get(u.author_id);
    const authorRole = (author?.role ?? "MAINTAINER") as UserRole;
    const hideAuthor =
      viewerRole === "MAINTAINER" && authorRole === "HOSTELLER";
    return {
      id: u.id,
      complaint_id: u.complaint_id,
      author_id: hideAuthor ? "anonymised" : u.author_id,
      author_name: hideAuthor
        ? ANONYMISED_REPORTER_LABEL
        : author?.full_name ?? "Staff Member",
      author_role: authorRole,
      status_after: u.status_after as ComplaintStatus,
      remarks: u.remarks,
      photo_url: u.photo_url,
      created_at: u.created_at,
    };
  });

  const activity: ActivityView[] = activityRows.map((item) => {
    const actor = item.actor_id ? userMap.get(item.actor_id) : undefined;
    const actorRole = item.actor_role as UserRole | "SYSTEM";
    const hideActor =
      actorRole === "HOSTELLER" &&
      (viewerRole === "MAINTAINER" ||
        (viewerRole === "HOSTELLER" && item.actor_id !== viewerUserId));

    return {
      id: item.id,
      complaint_id: item.complaint_id,
      actor_id: hideActor ? null : item.actor_id,
      actor_name:
        actorRole === "SYSTEM"
          ? "System"
          : hideActor
            ? ANONYMISED_REPORTER_LABEL
            : actor?.full_name ?? "User",
      actor_role: actorRole,
      action: item.action,
      from_status: item.from_status as ComplaintStatus | null,
      to_status: item.to_status as ComplaintStatus | null,
      message: item.message,
      metadata: (item.metadata ?? {}) as Record<string, unknown>,
      created_at: item.created_at,
    };
  });

  return {
    ...base,
    assignments,
    task_updates,
    activity,
  };
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("complaints")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }

    const row = data as ComplaintRow;

    if (user.role === "MAINTAINER" && row.current_assignee_id !== user.id) {
      return NextResponse.json(
        { error: "You can only view complaints assigned to you." },
        { status: 403 }
      );
    }

    if (
      user.role === "HOSTELLER" &&
      row.reporter_id !== user.id &&
      row.is_sensitive
    ) {
      return NextResponse.json(
        { error: "You do not have access to this complaint." },
        { status: 403 }
      );
    }

    const complaint = await buildComplaintDetail(row, user.role, user.id);
    return NextResponse.json({ complaint });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to load complaint details.") },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const auth = await requireApiUser();
  if (auth.error) return auth.error;
  const { user } = auth;

  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid complaint ID." }, { status: 400 });
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = patchComplaintSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const supabase = getSupabaseAdmin();

    const { data: existingData, error: fetchError } = await supabase
      .from("complaints")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!existingData) {
      return NextResponse.json({ error: "Complaint not found." }, { status: 404 });
    }

    const existing = existingData as ComplaintRow;

    const nowIso = new Date().toISOString();
    const updates: Record<string, unknown> = {
      version: existing.version + 1,
    };

    let activityAction = "UPDATED";
    let activityMessage = "";
    let activityMetadata: Record<string, unknown> = {};
    let nextStatus: ComplaintStatus = existing.status;

    let assignmentToCreate: {
      maintainer_id: string;
      maintainer_name: string;
      maintainer_department: string | null;
      due_at: string | null;
      notes: string | null;
    } | null = null;

    let taskUpdateToCreate: {
      status_after: ComplaintStatus;
      remarks: string;
      photo_url: string | null;
    } | null = null;

    const action = payload.action;

    // Security check before optimistic concurrency check so unauthorized users
    // receive 403 immediately and cannot probe ticket version numbers.
    if (user.role === "MAINTAINER" && existing.current_assignee_id !== user.id) {
      return NextResponse.json(
        { error: "Maintainers can only update tickets assigned to them." },
        { status: 403 }
      );
    }

    if (user.role === "HOSTELLER" && existing.reporter_id !== user.id) {
      return NextResponse.json(
        { error: "Only the reporting student can verify or reopen this complaint." },
        { status: 403 }
      );
    }

    // Check forbidden maintainer actions before optimistic concurrency check
    if (user.role === "MAINTAINER") {
      const requestedStatus: ComplaintStatus | undefined =
        action === "START_WORK"
          ? "IN_PROGRESS"
          : action === "MARK_AWAITING_VERIFICATION"
            ? "AWAITING_VERIFICATION"
            : payload.status;

      if (
        action === "FORCE_CLOSE" ||
        requestedStatus === "CLOSED" ||
        requestedStatus === "REJECTED"
      ) {
        return NextResponse.json(
          {
            error:
              "Maintainers cannot close or reject complaints. Mark as Awaiting Verification with remarks instead.",
          },
          { status: 403 }
        );
      }

      if (
        requestedStatus !== "IN_PROGRESS" &&
        requestedStatus !== "AWAITING_VERIFICATION"
      ) {
        return NextResponse.json(
          {
            error:
              "Maintainers can only move assigned tickets to IN_PROGRESS or AWAITING_VERIFICATION.",
          },
          { status: 403 }
        );
      }
    }

    // Optimistic concurrency pre-check (also enforced atomically on UPDATE below)
    if (existing.version !== payload.version) {
      return NextResponse.json(
        {
          error:
            "This complaint was updated by someone else. Please refresh to load the latest version.",
          current_version: existing.version,
        },
        { status: 409 }
      );
    }

    // ------------------------------------------------------------------
    // ROLE: MAINTAINER
    // ------------------------------------------------------------------
    if (user.role === "MAINTAINER") {
      if (existing.current_assignee_id !== user.id) {
        return NextResponse.json(
          { error: "Maintainers can only update tickets assigned to them." },
          { status: 403 }
        );
      }

      const targetStatus: ComplaintStatus | undefined =
        action === "START_WORK"
          ? "IN_PROGRESS"
          : action === "MARK_AWAITING_VERIFICATION"
            ? "AWAITING_VERIFICATION"
            : payload.status;

      if (action === "FORCE_CLOSE" || targetStatus === "CLOSED" || targetStatus === "REJECTED") {
        return NextResponse.json(
          {
            error:
              "Maintainers cannot close or reject complaints. Mark as Awaiting Verification with remarks instead.",
          },
          { status: 403 }
        );
      }

      if (targetStatus !== "IN_PROGRESS" && targetStatus !== "AWAITING_VERIFICATION") {
        return NextResponse.json(
          {
            error:
              "Maintainers can only move assigned tickets to IN_PROGRESS or AWAITING_VERIFICATION.",
          },
          { status: 403 }
        );
      }

      if (existing.status === "CLOSED" || existing.status === "REJECTED") {
        return NextResponse.json(
          { error: `Cannot update a complaint that is already ${existing.status}.` },
          { status: 400 }
        );
      }

      const remarks = payload.remarks?.trim() ?? "";
      if (targetStatus === "AWAITING_VERIFICATION" && remarks.length < 3) {
        return NextResponse.json(
          {
            error:
              "Completion remarks (at least 3 characters) are required when moving to AWAITING_VERIFICATION.",
          },
          { status: 400 }
        );
      }

      nextStatus = targetStatus;
      updates.status = targetStatus;
      if (targetStatus === "AWAITING_VERIFICATION") {
        updates.resolution_remarks = remarks;
      }

      const photoUrl =
        payload.photo_url && payload.photo_url.length > 0
          ? payload.photo_url
          : null;

      taskUpdateToCreate = {
        status_after: targetStatus,
        remarks:
          remarks ||
          (targetStatus === "IN_PROGRESS"
            ? "Work started on this complaint."
            : remarks),
        photo_url: photoUrl,
      };

      activityAction = "STATUS_CHANGED";
      activityMessage = taskUpdateToCreate.remarks;
      activityMetadata = { photo_url: photoUrl };
    }

    // ------------------------------------------------------------------
    // ROLE: HOSTELLER
    // ------------------------------------------------------------------
    else if (user.role === "HOSTELLER") {
      if (existing.reporter_id !== user.id) {
        return NextResponse.json(
          { error: "Only the reporting student can verify or reopen this complaint." },
          { status: 403 }
        );
      }

      const targetStatus: ComplaintStatus | undefined =
        action === "VERIFY_CLOSE"
          ? "CLOSED"
          : action === "REOPEN"
            ? "REOPENED"
            : payload.status;

      if (targetStatus !== "CLOSED" && targetStatus !== "REOPENED") {
        return NextResponse.json(
          {
            error:
              "Hostellers can only verify (CLOSED) or reopen (REOPENED) complaints awaiting verification.",
          },
          { status: 403 }
        );
      }

      if (existing.status !== "AWAITING_VERIFICATION") {
        return NextResponse.json(
          {
            error:
              "Only complaints in AWAITING_VERIFICATION status can be closed or reopened by the student.",
          },
          { status: 400 }
        );
      }

      if (targetStatus === "CLOSED") {
        nextStatus = "CLOSED";
        updates.status = "CLOSED";
        updates.closed_at = nowIso;
        activityAction = "VERIFIED_CLOSED";
        activityMessage =
          payload.remarks?.trim() || "Verified fixed by reporting hosteller.";
      } else {
        const reason = payload.reason?.trim() || payload.remarks?.trim() || "";
        if (reason.length < 5) {
          return NextResponse.json(
            { error: "Please provide a reason (at least 5 characters) to reopen this complaint." },
            { status: 400 }
          );
        }
        nextStatus = "REOPENED";
        updates.status = "REOPENED";
        updates.reopen_reason = reason;
        updates.closed_at = null;
        activityAction = "REOPENED";
        activityMessage = `Complaint reopened by student: ${reason}`;
      }
    }

    // ------------------------------------------------------------------
    // ROLE: WARDEN
    // ------------------------------------------------------------------
    else if (user.role === "WARDEN") {
      const resolvedAction =
        action ??
        (payload.maintainer_id
          ? "ASSIGN"
          : payload.status === "ACKNOWLEDGED"
            ? "ACKNOWLEDGE"
            : payload.status === "REJECTED"
              ? "REJECT"
              : payload.priority
                ? "UPDATE_PRIORITY"
                : undefined);

      if (!resolvedAction) {
        return NextResponse.json(
          { error: "Specify a valid warden action to perform." },
          { status: 400 }
        );
      }

      if (resolvedAction === "ACKNOWLEDGE") {
        if (existing.status !== "SUBMITTED" && existing.status !== "REOPENED") {
          return NextResponse.json(
            { error: `Cannot acknowledge a complaint in ${existing.status} status.` },
            { status: 400 }
          );
        }
        nextStatus = "ACKNOWLEDGED";
        updates.status = "ACKNOWLEDGED";
        if (payload.priority) {
          updates.priority = payload.priority as ComplaintPriority;
        }
        activityAction = "ACKNOWLEDGED";
        activityMessage = payload.priority
          ? `Acknowledged by Warden and set priority to ${payload.priority}.`
          : "Acknowledged by Warden.";
      } else if (resolvedAction === "UPDATE_PRIORITY") {
        if (!payload.priority) {
          return NextResponse.json(
            { error: "priority is required for UPDATE_PRIORITY." },
            { status: 400 }
          );
        }
        updates.priority = payload.priority;
        if (payload.due_at !== undefined) {
          updates.due_at = payload.due_at ? payload.due_at : null;
        }
        activityAction = "PRIORITY_UPDATED";
        activityMessage = `Priority changed from ${existing.priority} to ${payload.priority}.`;
        activityMetadata = {
          from_priority: existing.priority,
          to_priority: payload.priority,
        };
      } else if (resolvedAction === "ASSIGN" || resolvedAction === "REASSIGN") {
        if (existing.status === "CLOSED" || existing.status === "REJECTED") {
          return NextResponse.json(
            { error: `Cannot assign a ${existing.status} complaint.` },
            { status: 400 }
          );
        }
        if (!payload.maintainer_id) {
          return NextResponse.json(
            { error: "maintainer_id is required to assign this complaint." },
            { status: 400 }
          );
        }

        const { data: maintainerData, error: maintainerError } = await supabase
          .from("users")
          .select("id, full_name, role, department, is_active")
          .eq("id", payload.maintainer_id)
          .eq("role", "MAINTAINER")
          .eq("is_active", true)
          .maybeSingle();

        if (maintainerError || !maintainerData) {
          return NextResponse.json(
            { error: "Selected maintainer was not found or is inactive." },
            { status: 400 }
          );
        }

        const dueAt =
          payload.due_at && payload.due_at.length > 0 ? payload.due_at : null;
        const notes = payload.notes?.trim() || null;

        nextStatus = "ASSIGNED";
        updates.status = "ASSIGNED";
        updates.current_assignee_id = maintainerData.id;
        updates.due_at = dueAt;
        if (payload.priority) {
          updates.priority = payload.priority;
        }

        assignmentToCreate = {
          maintainer_id: maintainerData.id,
          maintainer_name: maintainerData.full_name,
          maintainer_department: maintainerData.department,
          due_at: dueAt,
          notes,
        };

        activityAction =
          existing.current_assignee_id && existing.current_assignee_id !== maintainerData.id
            ? "REASSIGNED"
            : "ASSIGNED";
        activityMessage = `Assigned to ${maintainerData.full_name}${
          maintainerData.department ? ` (${maintainerData.department})` : ""
        }.${notes ? ` Note: ${notes}` : ""}`;
        activityMetadata = {
          maintainer_id: maintainerData.id,
          due_at: dueAt,
        };
      } else if (resolvedAction === "ESCALATE") {
        if (existing.status === "CLOSED" || existing.status === "REJECTED") {
          return NextResponse.json(
            { error: `Cannot escalate a ${existing.status} complaint.` },
            { status: 400 }
          );
        }
        const reason = payload.reason?.trim() || "";
        if (reason.length < 3) {
          return NextResponse.json(
            { error: "Escalation reason (at least 3 characters) is required." },
            { status: 400 }
          );
        }
        updates.is_escalated = true;
        updates.escalation_reason = reason;
        updates.priority = "HIGH";
        activityAction = "ESCALATED";
        activityMessage = `Escalated by Warden (set to HIGH priority): ${reason}`;
      } else if (resolvedAction === "REJECT") {
        if (existing.status === "CLOSED" || existing.status === "REJECTED") {
          return NextResponse.json(
            { error: `Cannot reject a complaint that is already ${existing.status}.` },
            { status: 400 }
          );
        }
        const reason = payload.reason?.trim() || "";
        if (reason.length < 5) {
          return NextResponse.json(
            { error: "Rejection reason (at least 5 characters) is required." },
            { status: 400 }
          );
        }
        nextStatus = "REJECTED";
        updates.status = "REJECTED";
        updates.rejection_reason = reason;
        activityAction = "REJECTED";
        activityMessage = `Rejected by Warden: ${reason}`;
      } else if (resolvedAction === "FORCE_CLOSE") {
        if (existing.status !== "AWAITING_VERIFICATION") {
          return NextResponse.json(
            {
              error:
                "Admin override FORCE_CLOSE is only permitted when status is AWAITING_VERIFICATION.",
            },
            { status: 400 }
          );
        }
        const reason = payload.reason?.trim() || "";
        if (reason.length < 5) {
          return NextResponse.json(
            {
              error:
                "Mandatory override reason (at least 5 characters) is required for FORCE_CLOSE.",
            },
            { status: 400 }
          );
        }
        nextStatus = "CLOSED";
        updates.status = "CLOSED";
        updates.force_close_reason = reason;
        updates.closed_at = nowIso;
        activityAction = "FORCE_CLOSED";
        activityMessage = `Admin override (FORCE_CLOSE) by Warden: ${reason}`;
      } else {
        return NextResponse.json(
          { error: `Action ${resolvedAction} is not supported for WARDEN.` },
          { status: 403 }
        );
      }
    }

    // Perform atomic optimistic-locked update
    const { data: updatedData, error: updateError } = await supabase
      .from("complaints")
      .update(updates)
      .eq("id", id)
      .eq("version", payload.version)
      .select("*")
      .maybeSingle();

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!updatedData) {
      return NextResponse.json(
        {
          error:
            "Conflict detected: this complaint was modified concurrently. Please refresh and retry.",
        },
        { status: 409 }
      );
    }

    const updatedRow = updatedData as ComplaintRow;

    if (assignmentToCreate) {
      await supabase
        .from("assignments")
        .update({ is_active: false })
        .eq("complaint_id", id)
        .eq("is_active", true);

      await supabase.from("assignments").insert({
        complaint_id: id,
        maintainer_id: assignmentToCreate.maintainer_id,
        assigned_by: user.id,
        due_at: assignmentToCreate.due_at,
        notes: assignmentToCreate.notes,
        is_active: true,
      });
    }

    if (taskUpdateToCreate) {
      await supabase.from("task_updates").insert({
        complaint_id: id,
        author_id: user.id,
        status_after: taskUpdateToCreate.status_after,
        remarks: taskUpdateToCreate.remarks,
        photo_url: taskUpdateToCreate.photo_url,
      });
    }

    await logComplaintActivity({
      complaintId: id,
      actorId: user.id,
      actorRole: user.role,
      action: activityAction,
      fromStatus: existing.status,
      toStatus: nextStatus,
      message: activityMessage,
      metadata: activityMetadata,
    });

    const detail = await buildComplaintDetail(updatedRow, user.role, user.id);
    return NextResponse.json({ complaint: detail });
  } catch (err) {
    return NextResponse.json(
      { error: getApiErrorMessage(err, "Failed to update complaint.") },
      { status: 500 }
    );
  }
}
