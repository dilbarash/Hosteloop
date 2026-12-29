import { PRIORITY_LABELS } from "@/lib/constants";
import type { ComplaintPriority } from "@/types/hostelloop";

const PRIORITY_STYLES: Record<ComplaintPriority, string> = {
  LOW: "bg-[#F4F3EF] text-[#5C5C62] border-[#E2E0DA]",
  MEDIUM: "bg-[#F6F2E9] text-[#72531F] border-[#E2D8C3]",
  HIGH: "bg-[#F7EDED] text-[#7C2D2D] border-[#E2CACA]",
};

const PRIORITY_BARS: Record<ComplaintPriority, string> = {
  LOW: "bg-[#9A99A0]",
  MEDIUM: "bg-[#A3762C]",
  HIGH: "bg-[#9E3535]",
};

interface PriorityBadgeProps {
  priority: ComplaintPriority;
  className?: string;
}

export function PriorityBadge({ priority, className = "" }: PriorityBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 whitespace-nowrap ${PRIORITY_STYLES[priority]} ${className}`}
    >
      <span
        className={`h-2.5 w-0.5 shrink-0 rounded-sm ${PRIORITY_BARS[priority]}`}
        aria-hidden="true"
      />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
