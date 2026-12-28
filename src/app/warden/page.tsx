import { Suspense } from "react";
import { ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/shared/AppShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { requirePageUser } from "@/lib/auth";

async function WardenPortalContent() {
  const user = await requirePageUser(["WARDEN"]);

  return (
    <AppShell
      user={user}
      pageTitle="Warden Console"
      pageSubtitle={`Signed in as ${user.full_name} • Full Hostel Oversight`}
    >
      <div className="space-y-6">
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#142B50]">
                Phase 1 Foundation Ready
              </h2>
              <p className="mt-1 text-sm text-[#5B6B82]">
                Warden-only analytics, maintainer lookup, triage, assignment, escalation,
                rejection, and override APIs are ready. Full queue and analytics dashboards
                will be built in the next phase.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status="ACKNOWLEDGED" />
              <PriorityBadge priority="HIGH" />
            </div>
          </div>

          <div className="mt-6 border-t border-[#E8EEF8] pt-5">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
              Complaint Lifecycle
            </p>
            <LifecycleStepper status="ACKNOWLEDGED" />
          </div>
        </div>

        <EmptyState
          icon={ShieldAlert}
          title="Triage & analytics console coming next"
          description="In Phase 2, you will review incoming tickets, assign maintainers with due dates, post announcements, and track SLA metrics."
        />
      </div>
    </AppShell>
  );
}

export default function WardenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Loading Warden Console...
        </div>
      }
    >
      <WardenPortalContent />
    </Suspense>
  );
}
