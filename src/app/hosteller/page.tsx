import { Suspense } from "react";
import { ClipboardList } from "lucide-react";
import { AppShell } from "@/components/shared/AppShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requirePageUser } from "@/lib/auth";

async function HostellerPortalContent() {
  const user = await requirePageUser(["HOSTELLER"]);

  return (
    <AppShell
      user={user}
      pageTitle="Hosteller Portal"
      pageSubtitle={`Welcome back, ${user.full_name}${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#142B50]">
                Phase 1 Foundation Ready
              </h2>
              <p className="mt-1 text-sm text-[#5B6B82]">
                Your session, RBAC guards, database schema, and REST APIs are connected.
                Complaint submission, duplicate checking, and student verification UI
                arrive in the next phase.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status="SUBMITTED" />
              <PriorityBadge priority="MEDIUM" />
            </div>
          </div>

          <div className="mt-6 border-t border-[#E8EEF8] pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
              Complaint Lifecycle
            </p>
            <LifecycleStepper status="SUBMITTED" />
          </div>
        </div>

        <EmptyState
          icon={ClipboardList}
          title="Complaint workspace coming next"
          description="Use this portal in Phase 2 to submit maintenance issues, join duplicate reports, and verify completed repairs."
        />
      </div>
    </AppShell>
  );
}

export default function HostellerPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Loading Hosteller Portal...
        </div>
      }
    >
      <HostellerPortalContent />
    </Suspense>
  );
}
