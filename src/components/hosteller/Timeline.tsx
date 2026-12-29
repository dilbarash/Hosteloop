import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  MessageSquare,
  RotateCcw,
  Send,
  UserCheck,
  Users,
  Wrench,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import type { ActivityView } from "@/types/hostelloop";
import { stagger } from "./MotionStyles";
import { formatDate } from "./ui";

const ACTION_ICONS: Record<string, LucideIcon> = {
  CREATED: Send,
  ACKNOWLEDGED: Eye,
  ASSIGNED: UserCheck,
  REASSIGNED: UserCheck,
  STATUS_CHANGED: Wrench,
  SUPPORTED: Users,
  COMMENTED: MessageSquare,
  ESCALATED: AlertTriangle,
  REOPENED: RotateCcw,
  VERIFIED_CLOSED: CheckCircle2,
  FORCE_CLOSED: CheckCircle2,
  REJECTED: XCircle,
};

export function Timeline({ activity }: { activity: ActivityView[] }) {
  return (
    <ol className="mt-5">
      {activity.toReversed().map((item, i, all) => {
        const Icon = ACTION_ICONS[item.action] ?? MessageSquare;
        return (
          <li key={item.id} style={stagger(Math.min(i, 8))} className="hl-rise relative flex gap-4 pb-6 last:pb-0">
            {i < all.length - 1 ? (
              <span className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-[#DCE4F0]" aria-hidden="true" />
            ) : null}
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                i === 0 ? "bg-[#142B50] text-white" : "bg-[#E8EEF8] text-[#1D4E89]"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0 pt-1.5 text-sm">
              <p className="max-w-prose leading-relaxed break-words text-[#0F1E36]">{item.message}</p>
              <p className="mt-1 text-[#5B6B82]">
                {item.actor_name}, {formatDate(item.created_at)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
