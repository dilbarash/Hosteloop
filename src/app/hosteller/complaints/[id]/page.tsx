import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function HostellerComplaintDetailContent({ params }: PageProps) {
  const [user, { id }] = await Promise.all([
    requirePageUser(["HOSTELLER"]),
    params,
  ]);
  return (
    <AppShell
      user={user}
      pageTitle="Complaint Details"
      pageSubtitle={`Tracking ticket updates${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal user={user} initialTab="MINE" initialTicketId={id} />
    </AppShell>
  );
}

export default function HostellerComplaintDetailPage({ params }: PageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Loading Complaint Details...
        </div>
      }
    >
      <HostellerComplaintDetailContent params={params} />
    </Suspense>
  );
}
