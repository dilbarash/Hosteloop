import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

async function HostellerAnnouncementsContent() {
  const user = await requirePageUser(["HOSTELLER"]);
  return (
    <AppShell
      user={user}
      pageTitle="Announcements"
      pageSubtitle="Published notices from the hostel office"
    >
      <HostellerPortal user={user} initialTab="ANNOUNCEMENTS" />
    </AppShell>
  );
}

export default function HostellerAnnouncementsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading Announcements...
        </div>
      }
    >
      <HostellerAnnouncementsContent />
    </Suspense>
  );
}
