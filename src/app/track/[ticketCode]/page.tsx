import { Suspense } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  Clock,
  Lock,
  ShieldCheck,
  Tag,
  Users,
} from "lucide-react";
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
    <header className="border-b border-[#DCE4F0] bg-white">
      <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/login" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#142B50] text-white">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold leading-none text-[#142B50]">
              {APP_NAME}
            </p>
            <p className="mt-0.5 text-[11px] text-[#5B6B82]">
              Public Ticket Tracker
            </p>
          </div>
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6D4EC] bg-[#E8EEF8] px-3 py-1.5 text-xs font-semibold text-[#142B50] transition-colors hover:bg-[#dce6f5]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Sign in
        </Link>
      </div>
    </header>
  );
}

function TrackFooter() {
  return (
    <footer className="border-t border-[#DCE4F0] bg-white">
      <div className="mx-auto flex max-w-3xl items-start gap-2.5 px-4 py-3.5 text-xs text-[#5B6B82] sm:items-center sm:px-6">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 sm:mt-0" />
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
      <div className="rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-xs sm:p-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-[#142B50]">
          Unable to load ticket status
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5B6B82]">
          We could not fetch live tracking data right now. Please try again in a
          moment or sign in to HostelLoop.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#142B50] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4E89]"
        >
          Go to HostelLoop Login
        </Link>
      </div>
    );
  }

  if (!result || result.status !== "ok") {
    return (
      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-6 text-center shadow-xs sm:p-8">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#E8EEF8] text-[#1D4E89]">
          <Lock className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold text-[#142B50]">
          Ticket not available publicly
        </h1>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5B6B82]">
          No public maintenance ticket matches{" "}
          <span className="font-mono font-semibold text-[#142B50]">
            {decodeURIComponent(ticketCode).toUpperCase()}
          </span>
          . Sensitive safety or security complaints are never displayed on
          public tracking links.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#142B50] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4E89]"
        >
          Sign in to HostelLoop
        </Link>
      </div>
    );
  }

  const { ticket } = result;

  return (
    <div className="space-y-4">
      {/* Privacy Notice */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#C6D4EC] bg-[#E8EEF8] px-4 py-3 text-xs text-[#142B50] sm:text-sm">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4E89]" />
        <p>
          <span className="font-semibold">Read-only shared status.</span> For
          resident privacy, reporter name, email, room number, staff identity,
          descriptions, and internal comments are hidden on public links.
        </p>
      </div>

      {/* Main Ticket Card */}
      <section className="rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-md bg-[#142B50] px-2.5 py-1 font-mono text-xs font-semibold text-white">
            {ticket.ticket_code}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
          </div>
        </div>

        <h1 className="mt-3 text-lg font-bold leading-snug text-[#142B50] sm:text-xl">
          {ticket.title}
        </h1>

        {/* Safe public metadata grid */}
        <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-4 sm:grid-cols-4">
          <div className="space-y-0.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#5B6B82]">
              <Tag className="h-3.5 w-3.5 text-[#1D4E89]" />
              Category
            </dt>
            <dd className="text-sm font-semibold text-[#142B50]">
              {ticket.category}
            </dd>
          </div>

          <div className="space-y-0.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#5B6B82]">
              <Building2 className="h-3.5 w-3.5 text-[#1D4E89]" />
              Location
            </dt>
            <dd className="text-sm font-semibold text-[#142B50]">
              Block {ticket.block} &bull; Floor {ticket.floor}
            </dd>
          </div>

          <div className="space-y-0.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#5B6B82]">
              <Users className="h-3.5 w-3.5 text-[#1D4E89]" />
              Affected
            </dt>
            <dd className="text-sm font-semibold text-[#142B50]">
              {ticket.affected_count}{" "}
              {ticket.affected_count === 1 ? "resident" : "residents"}
            </dd>
          </div>

          <div className="space-y-0.5">
            <dt className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-[#5B6B82]">
              <Clock className="h-3.5 w-3.5 text-[#1D4E89]" />
              Last Updated
            </dt>
            <dd className="text-xs font-semibold leading-snug text-[#142B50]">
              {formatTimestamp(ticket.updated_at)}
            </dd>
          </div>
        </dl>

        {/* Lifecycle Stepper */}
        <div className="mt-6 border-t border-[#E8EEF8] pt-5">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
            Live Lifecycle Progress
          </h2>
          <LifecycleStepper status={ticket.status} />
        </div>
      </section>

      {/* Public Milestones Timeline */}
      <section className="rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#142B50]">
            Status Milestones
          </h2>
          <span className="text-xs text-[#5B6B82]">
            Opened {formatTimestamp(ticket.created_at)}
          </span>
        </div>

        {ticket.milestones.length === 0 ? (
          <p className="mt-4 text-sm text-[#5B6B82]">
            No public milestones recorded yet.
          </p>
        ) : (
          <ol className="mt-4 space-y-3 border-l-2 border-[#DCE4F0] pl-4">
            {ticket.milestones.map((milestone) => (
              <li key={milestone.id} className="relative">
                <span
                  className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1D4E89]"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#142B50]">
                  {milestone.label}
                </p>
                <p className="text-xs text-[#5B6B82]">
                  {formatTimestamp(milestone.created_at)}
                </p>
              </li>
            ))}
          </ol>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8EEF8] pt-4">
          <p className="text-xs text-[#5B6B82]">
            Affected by this issue? Sign in to add your support (&ldquo;I have
            this issue too&rdquo;) instead of opening a duplicate ticket.
          </p>
          <Link
            href="/login"
            className="inline-flex shrink-0 items-center rounded-lg bg-[#142B50] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4E89]"
          >
            Sign in to HostelLoop
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function TrackTicketPage(props: TrackPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F1F4F8]">
      <TrackHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-center text-sm text-[#5B6B82]">
              Loading live ticket status...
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
