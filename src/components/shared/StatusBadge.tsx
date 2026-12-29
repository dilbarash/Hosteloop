import { STATUS_LABELS } from "@/lib/constants";
import type { ComplaintStatus } from "@/types/hostelloop";

const STATUS_DOTS: Record<ComplaintStatus, string> = {
  SUBMITTED: "bg-[#6E7278]",
  ACKNOWLEDGED: "bg-[#3E6478]",
  ASSIGNED: "bg-[#4A5E7A]",
  IN_PROGRESS: "bg-[#9A6E26]",
  AWAITING_VERIFICATION: "bg-[#1C4946]",
  CLOSED: "bg-[#2F6A4F]",
  REOPENED: "bg-[#A8512A]",
  REJECTED: "bg-[#8F3A3A]",
};

const STATUS_PILLS: Record<ComplaintStatus, string> = {
  SUBMITTED: "bg-[#F4F3EF] text-[#3F3F44] border-[#DDDCD5]",
  ACKNOWLEDGED: "bg-[#EFF3F5] text-[#2F4E5E] border-[#D3DEE3]",
  ASSIGNED: "bg-[#F0F2F5] text-[#38485E] border-[#D5DBE3]",
  IN_PROGRESS: "bg-[#F7F3EA] text-[#735017] border-[#E4D7BE]",
  AWAITING_VERIFICATION: "bg-[#EBF1F0] text-[#1C4946] border-[#C5D6D4]",
  CLOSED: "bg-[#EDF4F0] text-[#25553F] border-[#C9DDD2]",
  REOPENED: "bg-[#F8EFEA] text-[#833E1E] border-[#E5CEC3]",
  REJECTED: "bg-[#F7EDED] text-[#722C2C] border-[#E3CCCC]",
};

interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

export function StatusBadge({ status, className = "" }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap ${STATUS_PILLS[status]} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_DOTS[status]}`}
        aria-hidden="true"
      />
      {STATUS_LABELS[status]}
    </span>
  );
}
