"use client";

import { useId, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { ActivityView } from "@/types/hostelloop";
import { ApiError, errorText, sendMessage } from "./api";
import { ErrorNote, fieldClass, labelClass, primaryButton, suggestionClass } from "./ui";

const LIMIT = 1500;
const SUGGESTIONS = [
  "I am available to inspect the issue today.",
  "Please confirm a suitable time for room access.",
  "A spare part is required before work can continue.",
  "The repair has been completed. Please check the result.",
];

export function MessageBox({
  complaintId,
  finished,
  onSent,
  onUnsure,
}: {
  complaintId: string;
  finished: boolean;
  onSent: (activity: ActivityView) => void;
  /** Called when no answer came back, to reload the timeline. */
  onUnsure: () => void;
}) {
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const busy = useRef(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || busy.current) return;
    busy.current = true;
    setSending(true);
    setError(null);
    try {
      onSent(await sendMessage(complaintId, message));
      setText("");
    } catch (err) {
      if (err instanceof ApiError && err.status === 0) {
        setError(
          "The connection dropped, so your message may or may not have been sent. Check the timeline below before sending it again."
        );
        onUnsure();
      } else {
        setError(errorText(err));
      }
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-3">
      <label htmlFor={id} className={labelClass}>
        Message the student and warden
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {SUGGESTIONS.slice(finished ? 3 : 0, finished ? 4 : 3).map((s) => (
          <button
            key={s}
            type="button"
            disabled={sending}
            onClick={() => {
              setText((now) => `${now.trim()} ${s}`.trim().slice(0, LIMIT));
              box.current?.focus();
            }}
            className={suggestionClass}
          >
            {s}
          </button>
        ))}
      </div>
      <textarea
        ref={box}
        id={id}
        rows={2}
        maxLength={LIMIT}
        placeholder="I'll come by at 4 pm today"
        disabled={sending}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-describedby={`${id}-help`}
        className={`${fieldClass} disabled:opacity-60`}
      />
      <p id={`${id}-help`} className="mt-1.5 text-sm text-[#5C5C62]">
        Both of them can read this, so leave out names and phone numbers. Follow your
        hostel&apos;s rules before entering a room.
      </p>
      {error ? (
        <div className="mt-2">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      <div className="mt-3 flex justify-end">
        <button type="submit" disabled={sending || !text.trim()} className={primaryButton}>
          {sending ? (
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-4 w-4" aria-hidden="true" />
          )}
          {sending ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
