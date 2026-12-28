import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import type { ComplaintPriority, ComplaintStatus } from "@/types/hostelloop";

export interface PublicMilestone {
  id: string;
  label: string;
  to_status: ComplaintStatus | null;
  created_at: string;
}

export interface PublicTicketView {
  ticket_code: string;
  title: string;
  category: string;
  block: string;
  floor: number;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  affected_count: number;
  created_at: string;
  updated_at: string;
  milestones: PublicMilestone[];
}

const TICKET_CODE_REGEX = /^[A-Za-z0-9-]{3,20}$/;

export function normalizeTicketCode(raw: string): string | null {
  const trimmed = decodeURIComponent(raw).trim().toUpperCase();
  if (!TICKET_CODE_REGEX.test(trimmed)) {
    return null;
  }
  return trimmed;
}

function getSafeMilestoneLabel(
  action: string,
  toStatus: ComplaintStatus | null
): string | null {
  switch (action) {
    case "CREATED":
      return "Complaint submitted";
    case "ACKNOWLEDGED":
      return "Acknowledged by hostel office";
    case "ASSIGNED":
      return "Assigned to maintenance team";
    case "REASSIGNED":
      return "Reassigned to maintenance team";
    case "STATUS_CHANGED":
      if (toStatus === "IN_PROGRESS") return "Maintenance work in progress";
      if (toStatus === "AWAITING_VERIFICATION") {
        return "Repair completed — awaiting verification";
      }
      return "Status updated";
    case "VERIFIED_CLOSED":
      return "Resolution verified and ticket closed";
    case "REOPENED":
      return "Reopened for further attention";
    case "ESCALATED":
      return "Escalated for priority review";
    case "SUPPORTED":
      return "Another resident reported the same issue";
    case "FORCE_CLOSED":
      return "Closed by hostel office";
    case "REJECTED":
      return "Ticket closed as invalid or duplicate";
    default:
      // Explicitly omit COMMENTED, PRIORITY_UPDATED, or any unknown/internal actions
      return null;
  }
}

/**
 * Fetches ONLY safe, non-PII public fields for a ticket code.
 * Returns null if not found or marked sensitive (safety/security issues are never public).
 */
export async function getPublicTicketByCode(
  rawTicketCode: string
): Promise<{ status: "ok"; ticket: PublicTicketView } | { status: "invalid" } | { status: "not_found" }> {
  const normalizedCode = normalizeTicketCode(rawTicketCode);
  if (!normalizedCode) {
    return { status: "invalid" };
  }

  const supabase = getSupabaseAdmin();

  const { data: complaint, error } = await supabase
    .from("complaints")
    .select(
      "id, ticket_code, title, category, block, floor, priority, status, affected_count, is_sensitive, created_at, updated_at"
    )
    .ilike("ticket_code", normalizedCode)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  // Return identical not_found for missing OR sensitive tickets so existence is never leaked
  if (!complaint || complaint.is_sensitive) {
    return { status: "not_found" };
  }

  const { data: activityRows, error: activityError } = await supabase
    .from("complaint_activity")
    .select("id, action, to_status, created_at")
    .eq("complaint_id", complaint.id)
    .in("action", [
      "CREATED",
      "ACKNOWLEDGED",
      "ASSIGNED",
      "REASSIGNED",
      "STATUS_CHANGED",
      "VERIFIED_CLOSED",
      "REOPENED",
      "ESCALATED",
      "SUPPORTED",
      "FORCE_CLOSED",
      "REJECTED",
    ])
    .order("created_at", { ascending: true });

  if (activityError) {
    throw new Error(activityError.message);
  }

  const milestones: PublicMilestone[] = [];
  for (const row of activityRows ?? []) {
    const toStatus = (row.to_status ?? null) as ComplaintStatus | null;
    const label = getSafeMilestoneLabel(row.action, toStatus);
    if (!label) continue;
    milestones.push({
      id: row.id,
      label,
      to_status: toStatus,
      created_at: row.created_at,
    });
  }

  return {
    status: "ok",
    ticket: {
      ticket_code: complaint.ticket_code,
      title: complaint.title,
      category: complaint.category,
      block: complaint.block,
      floor: complaint.floor,
      priority: complaint.priority as ComplaintPriority,
      status: complaint.status as ComplaintStatus,
      affected_count: complaint.affected_count,
      created_at: complaint.created_at,
      updated_at: complaint.updated_at,
      milestones,
    },
  };
}
