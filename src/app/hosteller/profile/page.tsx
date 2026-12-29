import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

async function HostellerProfileContent() {
  const user = await requirePageUser(["HOSTELLER"]);
  return (
    <AppShell
      user={user}
      pageTitle="Profile & Support"
      pageSubtitle={`${user.full_name}${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal user={user} initialTab="PROFILE" />
    </AppShell>
  );
}

export default function HostellerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading Profile...
        </div>
      }
    >
      <HostellerProfileContent />
    </Suspense>
  );
}
