import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, Lock } from "lucide-react";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { APP_NAME, EMERGENCY_DISCLAIMER } from "@/lib/constants";
import { getPublicTicketByCode } from "@/lib/track";

interface TrackPageProps {
  params: Promise<{ ticketCode: string }>;
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function TrackHeader() {
  return (
    <header className="border-b border-[#E2E0DA] bg-white">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/login" className="flex items-center gap-2">
          <span
            className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1C4946] font-mono text-[10px] font-semibold text-white"
            aria-hidden="true"
          >
            HL
          </span>
          <span className="text-sm font-semibold tracking-tight text-[#161618]">
            {APP_NAME}
          </span>
          <span className="text-xs text-[#85848A]">/ Track</span>
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-1 rounded-md border border-[#E2E0DA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#161618] transition-colors hover:bg-[#F0EFEA]"
        >
          <ArrowLeft className="h-3 w-3" />
          Sign in
        </Link>
      </div>
    </header>
  );
}

function TrackFooter() {
  return (
    <footer className="border-t border-[#E2E0DA] bg-[#F6F5F1]">
      <div className="mx-auto flex max-w-2xl items-start gap-2 px-4 py-3 text-[11px] leading-4 text-[#85848A] sm:items-center sm:px-6">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6E26] sm:mt-0" />
        <p>{EMERGENCY_DISCLAIMER}</p>
      </div>
    </footer>
  );
}

async function TrackContent({ params }: TrackPageProps) {
  const { ticketCode } = await params;

  let result: Awaited<ReturnType<typeof getPublicTicketByCode>> | null = null;
  let loadError = false;

  try {
    result = await getPublicTicketByCode(ticketCode);
  } catch {
    loadError = true;
  }

  if (loadError) {
    return (
      <div className="rounded-lg border border-[#E2E0DA] bg-white p-6 text-center">
        <p className="text-sm font-semibold text-[#161618]">
          Unable to load ticket
        </p>
        <p className="mx-auto mt-1 max-w-sm text-xs text-[#5C5C62]">
          Live status could not be fetched right now. Try again shortly.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153835]"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (!result || result.status !== "ok") {
    return (
      <div className="rounded-lg border border-[#E2E0DA] bg-white p-6 text-center">
        <Lock className="mx-auto mb-2.5 h-5 w-5 text-[#85848A]" />
        <h1 className="text-sm font-semibold text-[#161618]">
          Ticket not available publicly
        </h1>
        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-[#5C5C62]">
          No public ticket matches{" "}
          <span className="font-mono font-medium text-[#161618]">
            {decodeURIComponent(ticketCode).toUpperCase()}
          </span>
          . Sensitive safety or security reports are never shown here.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153835]"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  const { ticket } = result;

  return (
    <div className="overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
      {/* Receipt Header */}
      <div className="border-b border-[#E2E0DA] px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-lg font-semibold tracking-tight text-[#161618]">
            {ticket.ticket_code}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
        </div>
        <h1 className="mt-2.5 text-base font-semibold tracking-tight text-[#161618] sm:text-lg">
          {ticket.title}
        </h1>
      </div>

      {/* Receipt Metadata Strip */}
      <dl className="grid grid-cols-2 divide-x divide-y divide-[#E2E0DA] border-b border-[#E2E0DA] bg-[#F6F5F1]/60 text-xs sm:grid-cols-4 sm:divide-y-0">
        <div className="px-4 py-3 sm:px-5">
          <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
            Category
          </dt>
          <dd className="mt-1 font-medium text-[#161618]">{ticket.category}</dd>
        </div>
        <div className="px-4 py-3 sm:px-5">
          <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
            Location
          </dt>
          <dd className="mt-1 font-mono font-medium text-[#161618]">
            {ticket.block} · F{ticket.floor}
          </dd>
        </div>
        <div className="px-4 py-3 sm:px-5">
          <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
            Affected
          </dt>
          <dd className="mt-1 font-mono font-medium text-[#161618]">
            {ticket.affected_count} {ticket.affected_count === 1 ? "resident" : "residents"}
          </dd>
        </div>
        <div className="px-4 py-3 sm:px-5">
          <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
            Updated
          </dt>
          <dd className="mt-1 font-mono text-[11px] font-medium text-[#161618]">
            {formatTimestamp(ticket.updated_at)}
          </dd>
        </div>
      </dl>

      {/* Stepper */}
      <div className="border-b border-[#E2E0DA] px-5 py-5 sm:px-6">
        <p className="mb-3 text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
          Progress
        </p>
        <LifecycleStepper status={ticket.status} />
      </div>

      {/* Milestones */}
      <div className="px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
            Timeline
          </p>
          <span className="font-mono text-[11px] text-[#85848A]">
            Opened {formatTimestamp(ticket.created_at)}
          </span>
        </div>

        {ticket.milestones.length === 0 ? (
          <p className="mt-3 text-xs text-[#5C5C62]">No milestones recorded yet.</p>
        ) : (
          <ol className="mt-3 divide-y divide-[#E2E0DA]">
            {ticket.milestones.map((milestone) => (
              <li
                key={milestone.id}
                className="flex flex-col gap-0.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="text-sm text-[#161618]">{milestone.label}</span>
                <span className="shrink-0 font-mono text-[11px] text-[#85848A]">
                  {formatTimestamp(milestone.created_at)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Quiet Privacy Footer */}
      <div className="flex flex-col gap-3 border-t border-dashed border-[#D5D3CB] bg-[#F6F5F1] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p className="flex items-start gap-2 text-[11px] leading-4 text-[#5C5C62]">
          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#85848A]" />
          <span>
            Read-only receipt. Reporter name, room number, staff identity, and internal notes are hidden.
          </span>
        </p>
        <Link
          href="/login"
          className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#1C4946] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#153835]"
        >
          Sign in to support
        </Link>
      </div>
    </div>
  );
}

export default function TrackTicketPage(props: TrackPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F6F5F1] text-[#161618]">
      <TrackHeader />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Suspense
          fallback={
            <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-center text-xs text-[#5C5C62]">
              Loading ticket receipt…
            </div>
          }
        >
          <TrackContent params={props.params} />
        </Suspense>
      </main>
      <TrackFooter />
    </div>
  );
}
