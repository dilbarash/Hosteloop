import { CheckCircle2 } from "lucide-react";
import type { ComplaintView } from "@/types/hostelloop";
import { lightButton, outlineOnNavy } from "./ui";

/** Replaces the report form once the student has joined an existing ticket. */
export function JoinedPanel({
  ticket,
  onDone,
  onReportOther,
}: {
  ticket: ComplaintView;
  onDone: () => void;
  onReportOther: () => void;
}) {
  return (
    <section role="status" className="hl-rise rounded-3xl bg-[#142B50] p-6 text-white sm:p-10">
      <CheckCircle2 className="hl-pop h-10 w-10 text-emerald-300" aria-hidden="true" />
      <h2 className="mt-4 text-3xl font-bold tracking-tight">You&apos;ve joined this ticket</h2>
      <p className="mt-3 max-w-xl text-lg break-words text-blue-100">{ticket.title}</p>
      <p className="mt-2 max-w-xl text-blue-100">
        {ticket.affected_count} people are now counted on {ticket.ticket_code}, and the warden can
        see that. You don&apos;t need to send a report.
      </p>
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <button type="button" onClick={onDone} className={lightButton}>
          Back to my tickets
        </button>
        <a href={`/track/${ticket.ticket_code}`} target="_blank" rel="noreferrer" className={outlineOnNavy}>
          Track {ticket.ticket_code}
        </a>
        <button type="button" onClick={onReportOther} className={outlineOnNavy}>
          Report a different problem
        </button>
      </div>
    </section>
  );
}
