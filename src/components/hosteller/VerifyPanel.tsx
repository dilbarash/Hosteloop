"use client";

import { useState } from "react";
import { Check, Loader2, RotateCcw } from "lucide-react";
import type { ComplaintDetailView } from "@/types/hostelloop";
import { ApiError, errorText, resolveComplaint } from "./api";
import { RepairPhotos } from "./RepairPhotos";
import { ErrorNote, fieldClass, labelClass, primaryButton, secondaryButton } from "./ui";

interface VerifyPanelProps {
  complaint: ComplaintDetailView;
  photoUrl: string | null;
  /** How long the repair took, e.g. "2 days". */
  duration: string | null;
  onResolved: (complaint: ComplaintDetailView) => void;
  /** Reloads the ticket. Resolves to false if that failed. */
  onStale: () => Promise<boolean>;
}

export function VerifyPanel({ complaint, photoUrl, duration, onResolved, onStale }: VerifyPanelProps) {
  const [mode, setMode] = useState<"choose" | "close" | "reopen">("choose");
  const [returned, setReturned] = useState(false);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function switchMode(next: typeof mode) {
    setMode(next);
    if (next === "choose") setReturned(true);
    setError(null);
  }

  async function save(action: "VERIFY_CLOSE" | "REOPEN") {
    if (saving) return;
    const trimmed = reason.trim();
    if (action === "REOPEN" && trimmed.length < 5) {
      setError("Say what is still wrong, in at least 5 characters.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await resolveComplaint(
        complaint.id,
        action === "REOPEN"
          ? { version: complaint.version, action, reason: trimmed }
          : { version: complaint.version, action }
      );
      onResolved(updated);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Buttons stay locked until the latest version is on screen.
        const reloaded = await onStale();
        if (!reloaded) {
          setError("This ticket changed, but the latest version didn't load. Try again.");
        }
      } else {
        setError(errorText(err));
      }
      setSaving(false);
    }
  }

  const spinner = saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null;

  return (
    <section className="hl-rise rounded-3xl bg-white p-5 ring-2 ring-[#1D4E89] sm:p-7">
      <h3 className="text-2xl font-bold tracking-tight text-[#142B50]">Is it fixed?</h3>
      {complaint.resolution_remarks ? (
        <figure className="mt-3 rounded-2xl bg-[#E8EEF8] p-4">
          <blockquote className="max-w-prose text-base leading-relaxed break-words text-[#142B50]">
            {complaint.resolution_remarks}
          </blockquote>
          <figcaption className="mt-2 text-sm text-[#43536B]">
            {complaint.assignee_name ?? "The maintainer"}{duration ? `, ${duration} after you reported it` : ", after the repair"}
          </figcaption>
        </figure>
      ) : null}
      {photoUrl ? <RepairPhotos before={complaint.photo_url} after={photoUrl} /> : null}

      <div className="mt-4 space-y-4">
        {mode === "choose" ? (
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" autoFocus={returned} className={primaryButton} onClick={() => switchMode("close")}>
              <Check className="h-4 w-4" aria-hidden="true" />
              Yes, it&apos;s fixed
            </button>
            <button type="button" className={secondaryButton} onClick={() => switchMode("reopen")}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              No, reopen ticket
            </button>
          </div>
        ) : null}

        {mode === "close" ? (
          <>
            <p className="text-sm text-[#142B50]">
              Closing is final. If the problem comes back, you&apos;ll need to report it again.
            </p>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="button" autoFocus className={primaryButton} disabled={saving} onClick={() => void save("VERIFY_CLOSE")}>
                {spinner}
                Close ticket
              </button>
              <button type="button" className={secondaryButton} disabled={saving} onClick={() => switchMode("choose")}>
                Back
              </button>
            </div>
          </>
        ) : null}

        {mode === "reopen" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save("REOPEN");
            }}
          >
            <div>
              <label htmlFor="reopen-reason" className={labelClass}>What is still wrong?</label>
              <textarea id="reopen-reason" autoFocus disabled={saving} rows={3} maxLength={1500} value={reason} onChange={(e) => setReason(e.target.value)} className={fieldClass} />
            </div>
            {error ? <ErrorNote>{error}</ErrorNote> : null}
            <div className="flex flex-col gap-3 sm:flex-row">
              <button type="submit" className={primaryButton} disabled={saving}>
                {spinner}
                Reopen ticket
              </button>
              <button type="button" className={secondaryButton} disabled={saving} onClick={() => switchMode("choose")}>
                Back
              </button>
            </div>
          </form>
        ) : null}
      </div>
    </section>
  );
}
