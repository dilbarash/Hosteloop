export type UserRole = "HOSTELLER" | "WARDEN" | "MAINTAINER";

export type ComplaintStatus =
  | "SUBMITTED"
  | "ACKNOWLEDGED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "AWAITING_VERIFICATION"
  | "CLOSED"
  | "REOPENED"
  | "REJECTED";

export type ComplaintPriority = "LOW" | "MEDIUM" | "HIGH";

export type ComplaintCategory =
  | "Plumbing"
  | "Electrical"
  | "Carpentry"
  | "Cleaning"
  | "Internet"
  | "Other";

export type AnnouncementAudience = "ALL" | "HOSTELLER" | "MAINTAINER" | "WARDEN";

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  block: string | null;
  floor: number | null;
  room_number: string | null;
  department: string | null;
  is_active: boolean;
  created_at: string;
}

export interface PublicUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  block: string | null;
  floor: number | null;
  room_number: string | null;
  department: string | null;
}

export interface MaintainerSummary extends PublicUser {
  active_ticket_count: number;
  awaiting_verification_count: number;
}

export interface ComplaintRow {
  id: string;
  ticket_code: string;
  reporter_id: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  block: string;
  floor: number;
  room_number: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  photo_url: string | null;
  affected_count: number;
  is_escalated: boolean;
  escalation_reason: string | null;
  rejection_reason: string | null;
  reopen_reason: string | null;
  resolution_remarks: string | null;
  force_close_reason: string | null;
  current_assignee_id: string | null;
  due_at: string | null;
  version: number;
  is_sensitive: boolean;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface AssignmentView {
  id: string;
  complaint_id: string;
  maintainer_id: string;
  maintainer_name: string;
  maintainer_department: string | null;
  assigned_by: string;
  assigned_by_name: string | null;
  due_at: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TaskUpdateView {
  id: string;
  complaint_id: string;
  author_id: string;
  author_name: string;
  author_role: UserRole;
  status_after: ComplaintStatus;
  remarks: string;
  photo_url: string | null;
  created_at: string;
}

export interface ActivityView {
  id: string;
  complaint_id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: UserRole | "SYSTEM";
  action: string;
  from_status: ComplaintStatus | null;
  to_status: ComplaintStatus | null;
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ComplaintView {
  id: string;
  ticket_code: string;
  reporter_id: string | null;
  reporter_name: string;
  reporter_email: string | null;
  title: string;
  description: string;
  category: ComplaintCategory;
  block: string;
  floor: number;
  room_number: string;
  status: ComplaintStatus;
  priority: ComplaintPriority;
  photo_url: string | null;
  affected_count: number;
  has_supported?: boolean;
  is_escalated: boolean;
  escalation_reason: string | null;
  rejection_reason: string | null;
  reopen_reason: string | null;
  resolution_remarks: string | null;
  force_close_reason: string | null;
  current_assignee_id: string | null;
  assignee_name: string | null;
  assignee_department: string | null;
  due_at: string | null;
  version: number;
  is_sensitive: boolean;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
}

export interface ComplaintDetailView extends ComplaintView {
  assignments: AssignmentView[];
  task_updates: TaskUpdateView[];
  activity: ActivityView[];
}

export interface AnnouncementView {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  category: string;
  is_pinned: boolean;
  created_by: string;
  created_by_name: string;
  created_at: string;
  expires_at: string | null;
}

export interface AnalyticsSummary {
  totals: {
    total: number;
    active: number;
    awaiting_verification: number;
    closed: number;
    rejected: number;
    escalated: number;
    reopened: number;
    overdue: number;
    high_priority_active: number;
  };
  by_status: Record<ComplaintStatus, number>;
  by_category: Array<{ category: string; count: number }>;
  by_priority: Record<ComplaintPriority, number>;
  by_block: Array<{ block: string; count: number }>;
  avg_acknowledgement_hours?: number | null;
  avg_resolution_hours: number | null;
  maintainer_workload: Array<{
    maintainer_id: string;
    full_name: string;
    department: string | null;
    active_count: number;
    closed_count: number;
  }>;
}
