import crypto from "crypto";
import { ANONYMISED_REPORTER_LABEL } from "@/lib/constants";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type {
  ComplaintRow,
  ComplaintStatus,
  ComplaintView,
  UserRole,
} from "@/types/hostelloop";

export function generateTicketCode(): string {
  const num = crypto.randomInt(1000, 10000);
  return `HST-${num}`;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

export interface BasicUserLookup {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  department: string | null;
}

export async function fetchUserMap(
  userIds: Array<string | null | undefined>
): Promise<Map<string, BasicUserLookup>> {
  const uniqueIds = Array.from(
    new Set(userIds.filter((id): id is string => Boolean(id)))
  );
  const map = new Map<string, BasicUserLookup>();
  if (uniqueIds.length === 0) {
    return map;
  }

  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from("users")
    .select("id, full_name, email, role, department")
    .in("id", uniqueIds);

  if (data) {
    for (const row of data) {
      map.set(row.id, {
        id: row.id,
        full_name: row.full_name,
        email: row.email,
        role: row.role as UserRole,
        department: row.department,
      });
    }
  }

  return map;
}

export function mapComplaintForRole(
  row: ComplaintRow,
  viewerRole: UserRole,
  userMap: Map<string, BasicUserLookup>,
  options?: {
    hasSupported?: boolean;
    viewerUserId?: string;
  }
): ComplaintView {
  const reporter = userMap.get(row.reporter_id);
  const assignee = row.current_assignee_id
    ? userMap.get(row.current_assignee_id)
    : undefined;

  const shouldAnonymiseReporter =
    viewerRole === "MAINTAINER" ||
    (viewerRole === "HOSTELLER" &&
      options?.viewerUserId !== undefined &&
      row.reporter_id !== options.viewerUserId);

  return {
    id: row.id,
    ticket_code: row.ticket_code,
    reporter_id: shouldAnonymiseReporter ? null : row.reporter_id,
    reporter_name: shouldAnonymiseReporter
      ? ANONYMISED_REPORTER_LABEL
      : reporter?.full_name ?? "Unknown Student",
    reporter_email: shouldAnonymiseReporter ? null : reporter?.email ?? null,
    title: row.title,
    description: row.description,
    category: row.category,
    block: row.block,
    floor: row.floor,
    room_number: row.room_number,
    status: row.status,
    priority: row.priority,
    photo_url: row.photo_url,
    affected_count: row.affected_count,
    has_supported: options?.hasSupported,
    is_escalated: row.is_escalated,
    escalation_reason: row.escalation_reason,
    rejection_reason: row.rejection_reason,
    reopen_reason: row.reopen_reason,
    resolution_remarks: row.resolution_remarks,
    force_close_reason: row.force_close_reason,
    current_assignee_id: row.current_assignee_id,
    assignee_name: assignee?.full_name ?? null,
    assignee_department: assignee?.department ?? null,
    due_at: row.due_at,
    version: row.version,
    is_sensitive: row.is_sensitive,
    created_at: row.created_at,
    updated_at: row.updated_at,
    closed_at: row.closed_at,
  };
}

export async function logComplaintActivity(params: {
  complaintId: string;
  actorId: string | null;
  actorRole: UserRole | "SYSTEM";
  action: string;
  fromStatus?: ComplaintStatus | null;
  toStatus?: ComplaintStatus | null;
  message: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase.from("complaint_activity").insert({
    complaint_id: params.complaintId,
    actor_id: params.actorId,
    actor_role: params.actorRole,
    action: params.action,
    from_status: params.fromStatus ?? null,
    to_status: params.toStatus ?? null,
    message: params.message,
    metadata: params.metadata ?? {},
  });

  if (error) {
    console.error("Failed to log complaint activity:", error);
  }
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}
