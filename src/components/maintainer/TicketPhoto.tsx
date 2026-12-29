"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { Expand, ImageOff, X } from "lucide-react";
import { COMPLAINT_PHOTOS_BUCKET } from "@/lib/constants";
import { secondaryButton } from "./ui";

const STORAGE = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();

/** The API accepts any web address, so only show photos from HostelLoop's own storage. */
function isOwnPhoto(url: string): boolean {
  try {
    const { origin, protocol, pathname } = new URL(url);
    return (
      (STORAGE ? origin === new URL(STORAGE).origin : protocol === "https:") &&
      pathname.startsWith(`/storage/v1/object/public/${COMPLAINT_PHOTOS_BUCKET}/`)
    );
  } catch {
    return false;
  }
}

/** A photo that opens larger in a dialog. */
export function TicketPhoto({ url, alt }: { url: string; alt: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);

  // Close when Next hides this page.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  if (!isOwnPhoto(url)) {
    return (
      <div className="mt-2 flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-2xl bg-[#F1F4F8] p-4 text-center text-sm text-[#43536B]">
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        This photo is hidden because it isn&apos;t stored in HostelLoop.
      </div>
    );
  }

  if (state === "failed") {
    return (
      <div className="mt-2 flex aspect-[4/3] flex-col items-center justify-center gap-3 rounded-2xl bg-[#F1F4F8] p-4 text-center text-sm text-[#43536B]">
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        This photo didn&apos;t load.
        <button
          type="button"
          onClick={() => {
            setAttempt((n) => n + 1);
            setState("loading");
          }}
          className={secondaryButton}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={`Enlarge photo: ${alt}`}
        className={`group relative mt-2 block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#E1E8F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89] ${
          state === "loading" ? "motion-safe:animate-pulse" : ""
        }`}
      >
        <Image
          key={attempt}
          src={url}
          alt={alt}
          width={640}
          height={480}
          unoptimized
          referrerPolicy="no-referrer"
          onLoad={() => setState("ready")}
          onError={() => setState("failed")}
          className={`h-full w-full object-cover transition-opacity duration-300 motion-reduce:transition-none ${
            state === "ready" ? "" : "opacity-0"
          }`}
        />
        <span className="absolute right-2 bottom-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#142B50] text-white">
          <Expand className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={alt}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
        className="m-auto max-h-[92dvh] max-w-[94vw] overflow-visible rounded-2xl bg-white p-2 backdrop:bg-[#0F1E36]/80"
      >
        <Image
          src={url}
          alt={alt}
          width={1600}
          height={1200}
          unoptimized
          referrerPolicy="no-referrer"
          className="h-auto max-h-[80dvh] w-auto max-w-full rounded-xl object-contain"
        />
        <form method="dialog" className="mt-2 flex justify-end">
          <button className={secondaryButton}>
            <X className="h-4 w-4" aria-hidden="true" />
            Close
          </button>
        </form>
      </dialog>
    </>
  );
}
