"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { secondaryButton, textLink } from "./ui";

export function ShareButton({ ticketCode, title }: { ticketCode: string; title: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const path = `/track/${ticketCode}`;

  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: `${ticketCode}: ${title}`, url });
        return;
      } catch (err) {
        // Closing the share sheet is a choice, not a failure.
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="space-y-2 text-center">
      <button type="button" onClick={() => void share()} className={`${secondaryButton} w-full`}>
        {state === "copied" ? (
          <Check className="hl-pop h-4 w-4 text-emerald-700" aria-hidden="true" />
        ) : (
          <Share2 className="h-4 w-4" aria-hidden="true" />
        )}
        <span aria-live="polite">{state === "copied" ? "Link copied" : "Share ticket"}</span>
      </button>
      {state === "failed" ? (
        <p role="alert" className="text-sm text-rose-800">
          Couldn&apos;t copy the link. Open the public page and copy its address.
        </p>
      ) : null}
      <a href={path} target="_blank" rel="noreferrer" className={`${textLink} inline-flex min-h-11 items-center`}>
        Open public page
      </a>
    </div>
  );
}
