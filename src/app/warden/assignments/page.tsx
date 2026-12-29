import { Suspense } from "react";
import { AssignmentsList } from "@/components/warden/AssignmentsList";
import { WardenPageShell } from "@/components/warden/WardenPageShell";

export default function WardenAssignmentsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[#5C5C62]">Loading assignments...</div>}>
      <WardenPageShell pageTitle="Assignments" pageSubtitle="Active service team workload">
        <AssignmentsList />
      </WardenPageShell>
    </Suspense>
  );
}
