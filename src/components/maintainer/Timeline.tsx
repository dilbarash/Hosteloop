"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Flag,
  MessageSquare,
  RotateCcw,
  Send,
  UserCheck,
  Users,
  Wrench,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { ANONYMISED_REPORTER_LABEL } from "@/lib/constants";
import type { ActivityView } from "@/types/hostelloop";
import { formatDate, secondaryButton } from "./ui";

const ACTION_ICONS: Record<string, LucideIcon> = {
  CREATED: Send,
  ACKNOWLEDGED: Eye,
  ASSIGNED: UserCheck,
  REASSIGNED: UserCheck,
  PRIORITY_UPDATED: Flag,
  STATUS_CHANGED: Wrench,
  SUPPORTED: Users,
  COMMENTED: MessageSquare,
  ESCALATED: AlertTriangle,
  REOPENED: RotateCcw,
  VERIFIED_CLOSED: CheckCircle2,
  FORCE_CLOSED: CheckCircle2,
  REJECTED: XCircle,
};

const SHOWN = 4;

/** What kind of entry this is, in words, so colour and icon aren't the only cue. */
function kindOf(item: ActivityView): string {
  if (item.action === "REOPENED") return "Sent back";
  if (item.action === "VERIFIED_CLOSED") return "Verified by the student";
  if (item.action === "COMMENTED") return "Message";
  if (item.action === "CREATED") return "Reported";
  if (item.actor_role === "MAINTAINER") {
    return item.to_status === "AWAITING_VERIFICATION" ? "Work completed" : "Work update";
  }
  if (item.actor_role === "WARDEN") return "Warden action";
  return item.actor_role === "SYSTEM" ? "System" : "Student update";
}

export function Timeline({ activity }: { activity: ActivityView[] }) {
  const [all, setAll] = useState(false);
  const newest = activity.toReversed();
  const items = all ? newest : newest.slice(0, SHOWN);
  return (
    <>
      <ol className="mt-5">
        {items.map((item, i) => {
          const Icon = ACTION_ICONS[item.action] ?? MessageSquare;
          const fromStudent = item.actor_role === "HOSTELLER";
          return (
            <li key={item.id} className="relative flex gap-3.5 pb-5 last:pb-0">
              {i < items.length - 1 ? (
                <span className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-[#DCE4F0]" aria-hidden="true" />
              ) : null}
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                  item.action === "REOPENED"
                    ? "bg-orange-100 text-orange-900"
                    : i === 0
                      ? "bg-[#142B50] text-white"
                      : "bg-[#E8EEF8] text-[#1D4E89]"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 pt-1 text-sm">
                <p className="font-semibold text-[#142B50]">{kindOf(item)}</p>
                <p className="mt-0.5 max-w-prose leading-relaxed break-words whitespace-pre-line text-[#0F1E36]">
                  {item.message}
                </p>
                <p className="mt-1 text-[#5B6B82]">
                  {fromStudent ? ANONYMISED_REPORTER_LABEL : item.actor_name},{" "}
                  {formatDate(item.created_at)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
      {newest.length > SHOWN ? (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((value) => !value)}
          className={`${secondaryButton} mt-4`}
        >
          {all ? "Show latest only" : `Show all ${newest.length} entries`}
        </button>
      ) : null}
    </>
  );
}
