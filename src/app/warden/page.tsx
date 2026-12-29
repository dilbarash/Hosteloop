import { Suspense } from "react";
import { WardenPageShell } from "@/components/warden/WardenPageShell";
import { WardenDashboard } from "@/components/warden/WardenDashboard";

async function WardenPortalContent() {
  return (
    <WardenPageShell
      pageTitle="Warden Console"
      pageSubtitle="Full hostel oversight"
    >
      <WardenDashboard />
    </WardenPageShell>
  );
}

export default function WardenPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F6F5F1] text-sm text-[#5C5C62]">
          Loading Warden Console...
        </div>
      }
    >
      <WardenPortalContent />
    </Suspense>
  );
}
