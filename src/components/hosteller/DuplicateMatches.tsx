import { useState } from "react";
import { Loader2, Users } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ComplaintView } from "@/types/hostelloop";
import { errorText, supportComplaint } from "./api";
import { ErrorNote, secondaryButton, textLink } from "./ui";

interface DuplicateMatchesProps {
  matches: ComplaintView[];
  userId: string;
  confirmedDifferent: boolean;
  onConfirmDifferent: (value: boolean) => void;
  onSupported: (id: string, affectedCount: number) => void;
}

export function DuplicateMatches({
  matches,
  userId,
  confirmedDifferent,
  onConfirmDifferent,
  onSupported,
}: DuplicateMatchesProps) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSupport(id: string) {
    setPendingId(id);
    setError(null);
    try {
      const result = await supportComplaint(id);
      onSupported(id, result.affected_count);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="hl-rise rounded-2xl bg-[#E8EEF8] p-4 sm:p-5">
      <h3 className="text-base font-bold text-[#142B50]">
        {matches.length === 1
          ? "Someone may have reported this already"
          : `${matches.length} open tickets may already cover this`}
      </h3>
      <p className="mt-1 text-sm text-[#43536B]">
        If yours is the same problem, join that ticket instead of sending a new one.
      </p>

      <ul className="mt-3 space-y-3">
        {matches.map((match) => {
          const isMine = match.reporter_id === userId;
          return (
            <li key={match.id} className="rounded-xl bg-white p-4 ring-1 ring-[#C6D4EC]">
              <p className="font-medium break-words text-[#142B50]">{match.title}</p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[#5B6B82]">
                <span>{match.ticket_code}</span>
                <StatusBadge status={match.status} />
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  {match.affected_count} affected
                </span>
              </div>
              <div className="mt-3">
                {isMine ? (
                  <p className="text-sm font-medium text-[#142B50]">You reported this ticket.</p>
                ) : match.has_supported ? (
                  <p role="status" className="text-sm text-[#142B50]">
                    You&apos;re added to this ticket, so there&apos;s no need to report it again.{" "}
                    <a
                      href={`/track/${match.ticket_code}`}
                      target="_blank"
                      rel="noreferrer"
                      className={textLink}
                    >
                      Track {match.ticket_code}
                    </a>
                  </p>
                ) : (
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={pendingId !== null}
                    onClick={() => void handleSupport(match.id)}
                  >
                    {pendingId === match.id ? (
                      <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                    ) : null}
                    I have this issue too
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}

      <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-[#142B50]">
        <input
          type="checkbox"
          checked={confirmedDifferent}
          onChange={(e) => onConfirmDifferent(e.target.checked)}
          className="h-5 w-5 shrink-0 accent-[#142B50]"
        />
        This is a separate problem
      </label>
    </div>
  );
}
