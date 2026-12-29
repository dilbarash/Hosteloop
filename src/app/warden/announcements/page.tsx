import { Suspense } from "react";
import { AnnouncementsManager } from "@/components/warden/AnnouncementsManager";
import { WardenPageShell } from "@/components/warden/WardenPageShell";

export default function WardenAnnouncementsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#5C5C62]">Loading announcements...</div>}>
      <WardenPageShell pageTitle="Announcements" pageSubtitle="Published hostel notices">
        <AnnouncementsManager />
      </WardenPageShell>
    </Suspense>
  );
}
