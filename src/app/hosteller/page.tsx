import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

async function HostellerPortalContent() {
  const user = await requirePageUser(["HOSTELLER"]);

  return (
    <AppShell
      user={user}
      pageTitle="Hosteller Portal"
      pageSubtitle={`Welcome back, ${user.full_name}${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal user={user} />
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
