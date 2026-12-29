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
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-[#D5D3CB] bg-white px-6 py-10 text-center">
      <Icon className="mb-2.5 h-5 w-5 text-[#85848A]" strokeWidth={1.75} />
      <h3 className="text-sm font-semibold tracking-tight text-[#161618]">
        {title}
      </h3>
      <p className="mt-1 max-w-sm text-xs leading-5 text-[#5C5C62]">
        {description}
      </p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
