import { AlertTriangle, ArrowDown, Minus } from "lucide-react";
import { PRIORITY_LABELS } from "@/lib/constants";
import type { ComplaintPriority } from "@/types/hostelloop";

const PRIORITY_STYLES: Record<ComplaintPriority, string> = {
  LOW: "bg-slate-100 text-slate-700 border-slate-200",
  MEDIUM: "bg-[#E8EEF8] text-[#1D4E89] border-[#C6D4EC]",
  HIGH: "bg-rose-50 text-rose-700 border-rose-200",
};

interface PriorityBadgeProps {
  priority: ComplaintPriority;
  className?: string;
}

export function PriorityBadge({ priority, className = "" }: PriorityBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${PRIORITY_STYLES[priority]} ${className}`}
    >
      {priority === "HIGH" && <AlertTriangle className="h-3 w-3 shrink-0" />}
      {priority === "MEDIUM" && <Minus className="h-3 w-3 shrink-0" />}
      {priority === "LOW" && <ArrowDown className="h-3 w-3 shrink-0" />}
      {PRIORITY_LABELS[priority]}
    </span>
  );
}
