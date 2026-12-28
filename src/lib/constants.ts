import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  UserRole,
} from "@/types/hostelloop";

export const APP_NAME = "HostelLoop";
export const ANONYMISED_REPORTER_LABEL = "Student (Anonymised)";
export const SESSION_COOKIE_NAME = "hostelloop_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const MAX_ACTIVE_COMPLAINTS_PER_STUDENT = 5;
export const MAX_UPLOAD_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB
export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export const COMPLAINT_PHOTOS_BUCKET = "complaint-photos";

export const ROLES: readonly UserRole[] = [
  "HOSTELLER",
  "WARDEN",
  "MAINTAINER",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  HOSTELLER: "Hosteller",
  WARDEN: "Warden",
  MAINTAINER: "Maintainer",
};

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  HOSTELLER: "/hosteller",
  WARDEN: "/warden",
  MAINTAINER: "/maintainer",
};

export const ALL_STATUSES: readonly ComplaintStatus[] = [
  "SUBMITTED",
  "ACKNOWLEDGED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_VERIFICATION",
  "CLOSED",
  "REOPENED",
  "REJECTED",
] as const;

export const ACTIVE_COMPLAINT_STATUSES: readonly ComplaintStatus[] = [
  "SUBMITTED",
  "ACKNOWLEDGED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_VERIFICATION",
  "REOPENED",
] as const;

export const LIFECYCLE_STEPS: readonly ComplaintStatus[] = [
  "SUBMITTED",
  "ACKNOWLEDGED",
  "ASSIGNED",
  "IN_PROGRESS",
  "AWAITING_VERIFICATION",
  "CLOSED",
] as const;

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  SUBMITTED: "Submitted",
  ACKNOWLEDGED: "Acknowledged",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  AWAITING_VERIFICATION: "Awaiting Verification",
  CLOSED: "Closed",
  REOPENED: "Reopened",
  REJECTED: "Rejected",
};

export const PRIORITIES: readonly ComplaintPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
] as const;

export const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const COMPLAINT_CATEGORIES: readonly ComplaintCategory[] = [
  "Plumbing",
  "Electrical",
  "Carpentry",
  "Cleaning",
  "Internet",
  "Other",
] as const;

export const HOSTEL_BLOCKS = ["A", "B", "C", "D"] as const;

export const EMERGENCY_DISCLAIMER =
  "HostelLoop is for non-emergency hostel maintenance only and does not replace official campus emergency, fire, medical, or security channels.";

export interface DemoAccountOption {
  email: string;
  fullName: string;
  role: UserRole;
  subtitle: string;
}

export const DEMO_ACCOUNTS: readonly DemoAccountOption[] = [
  {
    email: "student@hostelloop.demo",
    fullName: "Aarav Sharma",
    role: "HOSTELLER",
    subtitle: "Block A • Floor 3 • Room A-304",
  },
  {
    email: "student2@hostelloop.demo",
    fullName: "Riya Nair",
    role: "HOSTELLER",
    subtitle: "Block A • Floor 3 • Room A-308",
  },
  {
    email: "warden@hostelloop.demo",
    fullName: "Dr. Suresh Rao",
    role: "WARDEN",
    subtitle: "Hostel Warden • Admin Block",
  },
  {
    email: "plumber@hostelloop.demo",
    fullName: "Ramesh Kumar",
    role: "MAINTAINER",
    subtitle: "Plumbing Department",
  },
  {
    email: "electrician@hostelloop.demo",
    fullName: "Kiran Verma",
    role: "MAINTAINER",
    subtitle: "Electrical Department",
  },
] as const;
