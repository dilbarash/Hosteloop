import { Suspense } from "react";
import { AnalyticsDashboard } from "@/components/warden/AnalyticsDashboard";
import { WardenPageShell } from "@/components/warden/WardenPageShell";

export default function WardenAnalyticsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#5C5C62]">Loading analytics...</div>}>
      <WardenPageShell pageTitle="Reports & Analytics" pageSubtitle="Database-driven maintenance metrics">
        <AnalyticsDashboard />
      </WardenPageShell>
    </Suspense>
  );
}
