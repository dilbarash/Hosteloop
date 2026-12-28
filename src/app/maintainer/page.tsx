import { Suspense } from "react";
import { Wrench } from "lucide-react";
import { AppShell } from "@/components/shared/AppShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requirePageUser } from "@/lib/auth";

async function MaintainerPortalContent() {
  const user = await requirePageUser(["MAINTAINER"]);

  return (
    <AppShell
      user={user}
      pageTitle="Maintainer Workspace"
      pageSubtitle={`${user.full_name}${user.department ? ` • ${user.department} Department` : ""}`}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#142B50]">
                Phase 1 Foundation Ready
              </h2>
              <p className="mt-1 text-sm text-[#5B6B82]">
                Role-scoped ticket APIs with reporter anonymisation and optimistic locking
                are active. Maintainers can move assigned tickets to In Progress or Awaiting
                Verification with required remarks.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status="IN_PROGRESS" />
              <PriorityBadge priority="LOW" />
            </div>
          </div>

          <div className="mt-6 border-t border-[#E8EEF8] pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
              Complaint Lifecycle
            </p>
            <LifecycleStepper status="IN_PROGRESS" />
          </div>
        </div>

        <EmptyState
          icon={Wrench}
          title="Assigned task board coming next"
          description="In Phase 2, you will inspect assigned repairs, upload completion photos, and submit remarks for student verification."
        />
      </div>
    </AppShell>
  );
}

export default function MaintainerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Loading Maintainer Workspace...
        </div>
      }
    >
      <MaintainerPortalContent />
    </Suspense>
  );
}
