import { STATUS_LABELS } from "@/lib/constants";
import type { ComplaintStatus } from "@/types/hostelloop";

const STATUS_STYLES: Record<ComplaintStatus, string> = {
  SUBMITTED: "bg-[#E8EEF8] text-[#142B50] border-[#C6D4EC]",
  ACKNOWLEDGED: "bg-sky-50 text-sky-800 border-sky-200",
  ASSIGNED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  IN_PROGRESS: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_VERIFICATION: "bg-purple-50 text-purple-800 border-purple-200",
  CLOSED: "bg-emerald-50 text-emerald-800 border-emerald-200",
  REOPENED: "bg-orange-50 text-orange-800 border-orange-200",
  REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
};

const STATUS_DOTS: Record<ComplaintStatus, string> = {
  SUBMITTED: "bg-[#1D4E89]",
  ACKNOWLEDGED: "bg-sky-600",
  ASSIGNED: "bg-indigo-600",
  IN_PROGRESS: "bg-amber-500",
  AWAITING_VERIFICATION: "bg-purple-600",
  CLOSED: "bg-emerald-600",
  REOPENED: "bg-orange-500",
  REJECTED: "bg-rose-600",
};

interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS_STYLES[status]} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full shrink-0 ${STATUS_DOTS[status]}`}
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
