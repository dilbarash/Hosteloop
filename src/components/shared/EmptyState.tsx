import type { LucideIcon } from "lucide-react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#C7D5E8] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E8EEF8] text-[#1D4E89]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="text-base font-semibold text-[#142B50]">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-[#5B6B82]">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
