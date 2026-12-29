import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

async function HostellerComplaintsContent() {
  const user = await requirePageUser(["HOSTELLER"]);
  return (
    <AppShell
      user={user}
      pageTitle="My Complaints"
      pageSubtitle={`Track and verify your maintenance tickets${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal user={user} initialTab="MINE" />
    </AppShell>
  );
}

export default function HostellerComplaintsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading My Complaints...
        </div>
      }
    >
      <HostellerComplaintsContent />
    </Suspense>
  );
}
