"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import type { ActivityView } from "@/types/hostelloop";
import { errorText, sendMessage } from "./api";
import { ErrorNote, fieldClass, labelClass, primaryButton } from "./ui";

export function MessageBox({
  complaintId,
  onSent,
}: {
  complaintId: string;
  onSent: (activity: ActivityView) => void;
}) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setError(null);
    try {
      onSent(await sendMessage(complaintId, message));
      setText("");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4">
      <label htmlFor="message" className={labelClass}>
        Message the warden and maintainer
      </label>
      <textarea
        id="message"
        rows={2}
        maxLength={1500}
        placeholder="I'm in the room after 5 pm"
        disabled={sending}
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={`${fieldClass} disabled:opacity-60`}
      />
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
          Send message
        </button>
      </div>
    </form>
  );
}
