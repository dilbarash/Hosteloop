import {
  Droplets,
  Hammer,
  HelpCircle,
  Sparkles,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { LIFECYCLE_STEPS, STATUS_LABELS } from "@/lib/constants";
import type { ComplaintCategory, ComplaintStatus, ComplaintView } from "@/types/hostelloop";
import { stagger } from "./MotionStyles";
import { formatDate } from "./ui";

export const CATEGORY_ICONS: Record<ComplaintCategory, LucideIcon> = {
  Plumbing: Droplets,
  Electrical: Zap,
  Carpentry: Hammer,
  Cleaning: Sparkles,
  Internet: Wifi,
  Other: HelpCircle,
};

export function isPast(c: Pick<ComplaintView, "status">): boolean {
  return c.status === "CLOSED" || c.status === "REJECTED";
}

export function isOverdue(c: ComplaintView): boolean {
  return (
    !isPast(c) &&
    c.status !== "AWAITING_VERIFICATION" &&
    c.due_at !== null &&
    new Date(c.due_at).getTime() < Date.now()
  );
}

/** One sentence telling the student what is happening now. */
export function currentState(c: ComplaintView): string {
  const maintainer = c.assignee_name ?? "A maintainer";
  switch (c.status) {
    case "SUBMITTED":
      return "Waiting for the warden to review it.";
    case "ACKNOWLEDGED":
      return "The warden has seen it and will assign someone next.";
    case "ASSIGNED":
      return `${maintainer} has been assigned.`;
    case "IN_PROGRESS":
      return `${maintainer} is working on it.`;
    case "AWAITING_VERIFICATION":
      return `${maintainer} says it's done. Check it and confirm it's fixed.`;
    case "REOPENED":
      return "You sent it back. Waiting for another repair.";
    case "CLOSED":
      return c.closed_at ? `Closed ${formatDate(c.closed_at)}.` : "Closed.";
    case "REJECTED":
      return c.rejection_reason ? `Rejected: ${c.rejection_reason}` : "Rejected by the warden.";
  }
}

function stepIndex(status: ComplaintStatus): number {
  // A reopened ticket goes back to the assignment stage.
  return LIFECYCLE_STEPS.indexOf(status === "REOPENED" ? "ASSIGNED" : status);
}

/** Six-part progress bar. `dark` is for use on navy, with step names. */
export function ProgressTrack({
  status,
  dark = false,
}: {
  status: ComplaintStatus;
  dark?: boolean;
}) {
  if (status === "REJECTED") return null;
  const current = stepIndex(status);
  const closed = status === "CLOSED";
  const label = `Step ${current + 1} of ${LIFECYCLE_STEPS.length}: ${STATUS_LABELS[status]}`;

  const colour = (i: number) => {
    if (closed) return dark ? "bg-emerald-400" : "bg-emerald-600";
    if (i < current) return dark ? "bg-[#8FB4E3]" : "bg-[#1D4E89]";
    if (i === current) return "bg-amber-400";
    return "bg-transparent";
  };

  return (
    <div>
      <div role="img" aria-label={label} className="flex gap-1.5">
        {LIFECYCLE_STEPS.map((step, i) => (
          <span key={step} className="min-w-0 flex-1">
            <span className={`block overflow-hidden rounded-full ${dark ? "h-2 bg-white/15" : "h-1.5 bg-[#DCE4F0]"}`}>
              <span
                key={`${status}-${i}`}
                style={stagger(i)}
                className={`hl-fill block h-full rounded-full ${colour(i)}`}
              >
                <span className={`block h-full ${i === current && !closed ? "hl-now" : ""}`} />
              </span>
            </span>
            {dark ? (
              <span
                className={`mt-2 hidden text-xs leading-tight sm:block ${
                  i === current ? "font-semibold text-white" : "text-blue-200"
                }`}
              >
                {STATUS_LABELS[step]}
              </span>
            ) : null}
          </span>
        ))}
      </div>
      {dark ? <p aria-hidden="true" className="mt-2 text-sm text-blue-100 sm:hidden">{label}</p> : null}
    </div>
  );
}
