import { Suspense } from "react";
import { ComplaintsManager } from "@/components/warden/ComplaintsManager";
import { WardenPageShell } from "@/components/warden/WardenPageShell";

export default function WardenComplaintsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#5B6B82]">Loading complaints...</div>}>
      <WardenPageShell pageTitle="Complaints" pageSubtitle="Triage and manage hostel complaints">
        <ComplaintsManager />
      </WardenPageShell>
    </Suspense>
  );
}
