import { Suspense } from "react";
import { HostellerPortal } from "@/components/hosteller/HostellerPortal";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";

interface HostellerPageProps {
  searchParams: Promise<{ section?: string | string[] }>;
}

async function HostellerPortalContent({
  searchParams,
}: HostellerPageProps) {
  const { section } = await searchParams;
  const initialTab = section === "CAMPUS" ? "CAMPUS" : "DASHBOARD";
  const user = await requirePageUser(["HOSTELLER"]);

  return (
    <AppShell
      user={user}
      pageTitle="Hosteller Portal"
      pageSubtitle={`Welcome back, ${user.full_name}${user.room_number ? ` • Room ${user.room_number}` : ""}`}
    >
      <HostellerPortal
        key={initialTab}
        user={user}
        initialTab={initialTab}
      />
    </AppShell>
  );
}

export default function HostellerPage({ searchParams }: HostellerPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading Hosteller Portal...
        </div>
      }
    >
      <HostellerPortalContent searchParams={searchParams} />
    </Suspense>
  );
}
