"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { getReturn, markReturning, onReturnChange } from "./returnTo";
import { ErrorNote, secondaryButton, textLink } from "./ui";

export function LoadingBlocks({ label }: { label: string }) {
  return (
    <div role="status" className="space-y-4">
      <span className="sr-only">{label}</span>
      <div className="h-40 rounded-3xl bg-[#DCE4F0] motion-safe:animate-pulse" />
      <div className="h-28 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
      <div className="h-28 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="space-y-3">
      <ErrorNote>{message}</ErrorNote>
      <button type="button" onClick={onRetry} className={secondaryButton}>
        Try again
      </button>
    </div>
  );
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`${textLink} inline-flex min-h-11 items-center gap-1.5`}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {children}
    </Link>
  );
}

/** Goes back to the list the maintainer came from, with its filters. */
export function BackToList() {
  const back = useSyncExternalStore(onReturnChange, getReturn, getReturn);
  return (
    <Link
      href={back.href}
      onClick={markReturning}
      className={`${textLink} inline-flex min-h-11 items-center gap-1.5`}
    >
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      {back.label}
    </Link>
  );
}
