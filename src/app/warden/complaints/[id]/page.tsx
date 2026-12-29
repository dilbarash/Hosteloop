import { Suspense } from "react";
import { ComplaintActions } from "@/components/warden/ComplaintActions";
import { WardenPageShell } from "@/components/warden/WardenPageShell";

interface PageProps {
  params: Promise<{ id: string }>;
}

async function WardenComplaintDetailContent({ params }: PageProps) {
  const { id } = await params;
  return (
    <WardenPageShell pageTitle="Complaint Details" pageSubtitle="Triage, assignment and verification">
      <ComplaintActions complaintId={id} />
    </WardenPageShell>
  );
}

export default function WardenComplaintDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="text-sm text-[#5C5C62]">Loading complaint...</div>}>
      <WardenComplaintDetailContent params={params} />
    </Suspense>
  );
}
