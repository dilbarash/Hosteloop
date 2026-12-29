"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, Info, Loader2, Lock, RotateCcw, UserRound } from "lucide-react";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ActivityView, ComplaintDetailView } from "@/types/hostelloop";
import { errorText, getComplaint } from "./api";
import { Confetti } from "./Confetti";
import { MessageBox } from "./MessageBox";
import { currentState, isOverdue, isPast, ProgressTrack } from "./progress";
import { RepairPhotos } from "./RepairPhotos";
import { ShareButton } from "./ShareButton";
import { TicketPhoto } from "./TicketPhoto";
import { Timeline } from "./Timeline";
import { ErrorNote, formatDate, formatDuration, outlineOnNavy, textLink } from "./ui";
import { usePolling } from "./usePolling";
import { VerifyPanel } from "./VerifyPanel";

interface Notice {
  kind: "done" | "loading" | "info";
  text: string;
}

interface TicketDetailProps {
  id: string;
  userId: string;
  justCreated: boolean;
  onBack: () => void;
  /** Called once the "report sent" message has been shown. */
  onSeen: () => void;
  onChanged: (complaint: ComplaintDetailView) => void;
  onReportAgain: (id: string) => void;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function outcomeReason(c: ComplaintDetailView): { label: string; text: string } | null {
  if (c.status === "REOPENED" && c.reopen_reason) {
    return { label: "Why you sent it back", text: c.reopen_reason };
  }
  if (c.status === "CLOSED" && c.force_close_reason) {
    return { label: "Closed by the warden", text: c.force_close_reason };
  }
  return null;
}

/**
 * Background refreshes can finish after the student's own action. Keep the newer
 * version, and keep messages the refresh was too early to include.
 */
function mergeTicket(
  shown: ComplaintDetailView | null,
  incoming: ComplaintDetailView
): ComplaintDetailView {
  if (!shown) return incoming;
  if (shown.version > incoming.version) return shown;
  return { ...incoming, activity: mergeActivity(incoming.activity, shown.activity) };
}

function mergeActivity(first: ActivityView[], second: ActivityView[]): ActivityView[] {
  const known = new Set(first.map((item) => item.id));
  return [...first, ...second.filter((item) => !known.has(item.id))].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
}

export function TicketDetail({
  id,
  userId,
  justCreated,
  onBack,
  onSeen,
  onChanged,
  onReportAgain,
}: TicketDetailProps) {
  const [complaint, setComplaint] = useState<ComplaintDetailView | null>(null);
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(
    justCreated ? { kind: "done", text: "Report sent. The warden will review it next." } : null
  );
  useEffect(() => {
    if (justCreated) onSeen();
  }, [justCreated, onSeen]);

  const load = useCallback(
    async (signal?: AbortSignal, quiet = false): Promise<boolean> => {
      try {
        const data = await getComplaint(id, signal);
        if (signal?.aborted) return false;
        if (data.reporter_id !== userId) {
          setError("This ticket isn't one of yours.");
          return false;
        }
        setComplaint((shown) => mergeTicket(shown, data));
        setError(null);
        return true;
      } catch (err) {
        // A failed background refresh shouldn't interrupt a ticket already on screen.
        if (!signal?.aborted && !quiet) setError(errorText(err));
        return false;
      }
    },
    [id, userId]
  );

  const poll = useCallback(
    async (signal: AbortSignal, background: boolean) => {
      await load(signal, background);
    },
    [load]
  );
  usePolling(poll);

  async function reloadStale(): Promise<boolean> {
    setNotice({ kind: "loading", text: "This ticket changed. Loading the latest version…" });
    const loaded = await load(undefined, true);
    setNotice(
      loaded ? { kind: "info", text: "This ticket changed. You're now seeing the latest version." } : null
    );
    return loaded;
  }

  const finishedAt = complaint?.task_updates.find(
    (u) => u.status_after === "AWAITING_VERIFICATION"
  )?.created_at;
  const completionPhoto = complaint?.task_updates.find(
    (u) => u.status_after === "AWAITING_VERIFICATION"
  )?.photo_url;

  const reason = complaint ? outcomeReason(complaint) : null;

  return (
    <div className="space-y-5">
      {celebrate ? <Confetti /> : null}
      <button
        type="button"
        onClick={onBack}
        className={`${textLink} inline-flex min-h-11 items-center gap-1.5`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        My tickets
      </button>

      {notice ? (
        <p
          role="status"
          className="flex items-center gap-3 rounded-2xl bg-[#1D4E89] px-5 py-4 text-base font-semibold text-white hl-rise"
        >
          {notice.kind === "done" ? (
            <CheckCircle2 className="hl-pop h-6 w-6 shrink-0" aria-hidden="true" />
          ) : notice.kind === "loading" ? (
            <Loader2 className="h-6 w-6 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <Info className="h-6 w-6 shrink-0" aria-hidden="true" />
          )}
          {notice.text}
        </p>
      ) : null}

      {error ? (
        <ErrorNote>
          {error}{" "}
          <button type="button" onClick={() => void load()} className={textLink}>
            Reload ticket
          </button>
        </ErrorNote>
      ) : null}

      {!complaint && !error ? (
        <div role="status">
          <span className="sr-only">Loading ticket</span>
          <div className="h-60 rounded-3xl bg-[#DCE4F0] motion-safe:animate-pulse" />
        </div>
      ) : null}

      {complaint ? (
        <>
          <header className="hl-rise rounded-3xl bg-[#142B50] p-5 text-white sm:p-8">
            <div className="flex flex-wrap items-center gap-2.5 text-sm text-blue-100">
              <span className="font-semibold text-white">{complaint.ticket_code}</span>
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
              {complaint.is_escalated ? (
                <span className="font-medium text-amber-300">Escalated by the warden</span>
              ) : null}
            </div>
            <h2 className="mt-4 max-w-3xl text-2xl leading-tight font-bold tracking-tight text-balance break-words sm:text-4xl">
              {complaint.title}
            </h2>
            <p className="mt-2 max-w-2xl text-base break-words text-blue-100">
              {currentState(complaint)}
            </p>
            <div className="mt-7">
              <ProgressTrack status={complaint.status} dark />
            </div>
            {complaint.status === "CLOSED" ? (
              <button type="button" onClick={() => onReportAgain(complaint.id)} className={`${outlineOnNavy} mt-6`}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Report this problem again
              </button>
            ) : null}
          </header>

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-5">
              {complaint.status === "AWAITING_VERIFICATION" ? (
                <VerifyPanel
                  complaint={complaint}
                  photoUrl={completionPhoto ?? null}
                  duration={finishedAt ? formatDuration(complaint.created_at, finishedAt) : null}
                  onResolved={(updated) => {
                    setComplaint(updated);
                    setCelebrate(updated.status === "CLOSED");
                    onChanged(updated);
                    setNotice({
                      kind: "done",
                      text:
                        updated.status === "CLOSED"
                          ? "Ticket closed. Thanks for checking the repair."
                          : "Ticket reopened. The warden and maintainer can see your reason.",
                    });
                    window.scrollTo({ top: 0 });
                  }}
                  onStale={reloadStale}
                />
              ) : null}

              {reason ? (
                <section className="rounded-2xl bg-amber-50 p-5 text-sm ring-1 ring-amber-300">
                  <h3 className="font-semibold text-[#142B50]">{reason.label}</h3>
                  <p className="mt-1 max-w-prose leading-relaxed break-words text-[#43536B]">
                    {reason.text}
                  </p>
                </section>
              ) : null}

              <section className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE4F0] sm:p-7">
                <h3 className="text-lg font-bold text-[#142B50]">What you reported</h3>
                <p className="mt-2 max-w-prose text-base leading-relaxed break-words whitespace-pre-line text-[#0F1E36]">
                  {complaint.description}
                </p>
                {complaint.status !== "AWAITING_VERIFICATION" && completionPhoto ? (
                  <RepairPhotos before={complaint.photo_url} after={completionPhoto} />
                ) : complaint.photo_url && !completionPhoto ? (
                  <TicketPhoto url={complaint.photo_url} alt="Photo you attached to the report" />
                ) : null}
              </section>

              <section className="rounded-3xl bg-white p-5 ring-1 ring-[#DCE4F0] sm:p-7">
                <h3 className="text-lg font-bold text-[#142B50]">Messages and history</h3>
                {isPast(complaint) ? null : (
                  <MessageBox
                    complaintId={complaint.id}
                    onSent={(activity) =>
                      setComplaint((shown) =>
                        shown
                          ? { ...shown, activity: mergeActivity(shown.activity, [activity]) }
                          : shown
                      )
                    }
                  />
                )}
                <Timeline activity={complaint.activity} />
              </section>
            </div>

            <aside className="space-y-5 rounded-3xl bg-[#E8EEF8] p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#142B50] font-semibold text-white">
                  {complaint.assignee_name ? (
                    initials(complaint.assignee_name)
                  ) : (
                    <UserRound className="h-5 w-5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-semibold break-words text-[#142B50]">
                    {complaint.assignee_name ?? "No maintainer yet"}
                  </p>
                  <p className="text-sm text-[#43536B]">
                    {complaint.assignee_name
                      ? `${complaint.assignee_department ?? "Hostel"} maintainer`
                      : "The warden assigns one"}
                  </p>
                </div>
              </div>

              <dl className="space-y-4 border-t border-[#C6D4EC] pt-5 text-sm">
                {[
                  ["Place", `Block ${complaint.block}, floor ${complaint.floor}, room ${complaint.room_number}`],
                  ["Type", complaint.category],
                  [
                    isOverdue(complaint) ? "Was due" : "Due",
                    complaint.due_at ? formatDate(complaint.due_at) : "No date set",
                  ],
                  ["People affected", String(complaint.affected_count)],
                  ["Reported", formatDate(complaint.created_at)],
                ].map(([term, value]) => (
                  <div key={term}>
                    <dt className="text-[#43536B]">{term}</dt>
                    <dd
                      className={`mt-0.5 font-semibold break-words ${
                        term === "Was due" ? "text-rose-700" : "text-[#142B50]"
                      }`}
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {complaint.is_sensitive ? (
                <p className="flex items-start gap-2 border-t border-[#C6D4EC] pt-5 text-sm text-[#43536B]">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  This ticket is private and has no public link.
                </p>
              ) : (
                <ShareButton ticketCode={complaint.ticket_code} title={complaint.title} />
              )}
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
