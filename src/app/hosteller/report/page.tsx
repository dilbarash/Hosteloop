import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

async function HostellerReportContent() {
  const user = await requirePageUser(["HOSTELLER"]);
  return (
    <AppShell
      user={user}
      pageTitle="Report an Issue"
      pageSubtitle={`Submit a maintenance ticket${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal user={user} initialTab="DASHBOARD" initialOpenCreate />
    </AppShell>
  );
}

export default function HostellerReportPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading Report Form...
        </div>
      }
    >
      <HostellerReportContent />
    </Suspense>
  );
}
