"use client";

import { useState } from "react";
import { ImageOff } from "lucide-react";
import type { ComplaintDetailView } from "@/types/hostelloop";
import { TicketPhoto } from "./TicketPhoto";
import { attemptsOf } from "./tasks";
import { cardClass, chipClass, formatDate, headingClass } from "./ui";

function Side({ title, note, url, alt, empty }: {
  title: string;
  note: string;
  url: string | null;
  alt: string;
  empty: string;
}) {
  return (
    <figure className="min-w-0">
      <figcaption>
        <span className="block font-semibold text-[#142B50]">{title}</span>
        <span className="block text-sm text-[#5B6B82]">{note}</span>
      </figcaption>
      {url ? (
        <TicketPhoto key={url} url={url} alt={alt} />
      ) : (
        <div className="mt-2 flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-2xl bg-[#F1F4F8] p-4 text-center text-sm text-[#5B6B82]">
          <ImageOff className="h-6 w-6" aria-hidden="true" />
          {empty}
        </div>
      )}
    </figure>
  );
}

/**
 * The reported problem next to the repair. Each repair attempt keeps its own
 * photo, so an old photo is never shown as proof of a newer repair.
 */
export function Evidence({ task }: { task: ComplaintDetailView }) {
  const attempts = attemptsOf(task);
  const [picked, setPicked] = useState<string | null>(null);
  const [side, setSide] = useState<"before" | "after">("after");
  const attempt = attempts.find((a) => a.id === picked) ?? attempts.at(-1);
  const progress = task.task_updates.filter(
    (u) => u.photo_url && u.status_after !== "AWAITING_VERIFICATION"
  );
  const number = attempt ? attempts.indexOf(attempt) + 1 : 0;

  const before = (
    <Side
      title={attempt ? "Before" : "Reported issue"}
      note={attempt ? "Reported issue" : "From the student"}
      url={task.photo_url}
      alt="The problem the student reported"
      empty="The student didn't add a photo."
    />
  );

  return (
    <section className={cardClass}>
      <h3 className={headingClass}>{attempt ? "Before and after" : "Photos"}</h3>
      {attempts.length > 1 ? (
        <div role="group" aria-label="Choose a repair attempt" className="mt-3 flex flex-wrap gap-2">
          {attempts.map((a, i) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={a === attempt}
              onClick={() => setPicked(a.id)}
              className={chipClass}
            >
              Repair {i + 1}
              {i === attempts.length - 1 ? " (latest)" : ""}
            </button>
          ))}
        </div>
      ) : null}

      {!attempt ? (
        task.photo_url ? (
          <div className="mt-3 sm:max-w-sm">{before}</div>
        ) : (
          <p className="mt-2 flex items-center gap-2 text-sm text-[#5B6B82]">
            <ImageOff className="h-4 w-4" aria-hidden="true" />
            The student didn&apos;t add a photo.
          </p>
        )
      ) : (
        <>
          <div role="group" aria-label="Photo to show" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[#E8EEF8] p-1 sm:hidden">
            {(["before", "after"] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={side === key}
                onClick={() => setSide(key)}
                className="min-h-11 rounded-lg text-sm font-semibold text-[#43536B] transition-colors focus-visible:outline-2 focus-visible:outline-[#1D4E89] aria-pressed:bg-white aria-pressed:text-[#142B50]"
              >
                {key === "before" ? "Before" : "After"}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-5 sm:grid-cols-2">
            <div className={side === "before" ? "" : "hidden sm:block"}>{before}</div>
            <div className={side === "after" ? "" : "hidden sm:block"}>
              <Side
                title="After"
                note={`${attempts.length > 1 ? `Repair ${number}, ` : task.reopen_reason ? "Repair that was sent back, " : "Completed repair, "}${formatDate(attempt.created_at)}`}
                url={attempt.photo_url}
                alt={`The completed repair, ${formatDate(attempt.created_at)}`}
                empty="No photo was added to this repair."
              />
            </div>
          </div>
          <p className="mt-3 max-w-prose text-sm break-words whitespace-pre-line text-[#0F1E36]">
            {attempt.remarks}
          </p>
        </>
      )}

      {progress.length > 0 ? (
        <details className="mt-4 border-t border-[#E8EEF8] pt-2">
          <summary className="min-h-11 cursor-pointer rounded py-2.5 text-sm font-semibold text-[#1D4E89] focus-visible:outline-2 focus-visible:outline-[#1D4E89]">
            Photos taken during the work ({progress.length})
          </summary>
          <div className="mt-2 grid gap-5 sm:grid-cols-2">
            {progress.map((u) => (
              <Side
                key={u.id}
                title="Work update"
                note={formatDate(u.created_at)}
                url={u.photo_url}
                alt={`Photo from the work update on ${formatDate(u.created_at)}`}
                empty=""
              />
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}
