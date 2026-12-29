"use client";

import { useCallback, useId, useRef } from "react";
import { Camera, Loader2 } from "lucide-react";
import { ALLOWED_UPLOAD_MIME_TYPES } from "@/lib/constants";
import { shrinkPhoto } from "./shrinkPhoto";
import { labelClass, secondaryButton, textLink } from "./ui";

export type PhotoState =
  | { status: "none" }
  | { status: "preparing" }
  | { status: "ready"; file: File }
  | { status: "failed"; message: string };

const MAX_ORIGINAL_BYTES = 40 * 1024 * 1024;

function problemWith(file: File): string | null {
  if (file.size === 0) return "That photo is empty. Choose another one.";
  if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
    return "Only JPEG, PNG and WebP photos work. Choose another one.";
  }
  if (file.size > MAX_ORIGINAL_BYTES) return "That photo is over 40 MB. Choose a smaller one.";
  return null;
}

/** The object URL lives exactly as long as the preview is on screen. */
export function PhotoPreview({ file, className }: { file: File; className: string }) {
  const show = useCallback(
    (element: HTMLDivElement | null) => {
      if (!element) return;
      const url = URL.createObjectURL(file);
      element.style.backgroundImage = `url("${url}")`;
      return () => URL.revokeObjectURL(url);
    },
    [file]
  );
  return (
    <div
      ref={show}
      role="img"
      aria-label="Your completion photo"
      className={`hl-pop bg-cover bg-center ${className}`}
    />
  );
}

export function PhotoField({
  photo,
  onChange,
}: {
  photo: PhotoState;
  onChange: (photo: PhotoState) => void;
}) {
  const latest = useRef(0);
  const id = useId();

  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0];
    // Lets the same photo be picked again.
    input.value = "";
    // Closing the camera without a photo keeps the current one.
    if (!file) return;
    const attempt = ++latest.current;
    const problem = problemWith(file);
    if (problem) return onChange({ status: "failed", message: problem });
    onChange({ status: "preparing" });
    const ready = await shrinkPhoto(file);
    if (attempt !== latest.current) return;
    onChange(
      ready
        ? { status: "ready", file: ready }
        : { status: "failed", message: "That photo couldn't be opened. Try another one." }
    );
  }

  function remove() {
    latest.current++;
    onChange({ status: "none" });
  }

  const input = (
    <input
      id={id}
      type="file"
      accept={ALLOWED_UPLOAD_MIME_TYPES.join(",")}
      onChange={(e) => void choose(e.target)}
      className="sr-only"
    />
  );
  const pickClass =
    "relative cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1D4E89]";

  return (
    <div>
      <span className={labelClass}>Completion photo (optional)</span>
      <div className="mt-1.5 rounded-xl border-2 border-dashed border-[#7388A6] bg-[#F7F9FC]">
        {photo.status === "preparing" ? (
          <p role="status" className="flex items-center justify-center gap-2 px-4 py-9 text-sm text-[#43536B]">
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
            Preparing photo…
          </p>
        ) : photo.status === "ready" ? (
          <div className="flex items-center gap-4 p-3">
            <PhotoPreview file={photo.file} className="h-24 w-24 shrink-0 rounded-lg" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#142B50]">Photo ready</p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                <label className={`${textLink} ${pickClass} inline-flex min-h-11 items-center`}>
                  Replace
                  {input}
                </label>
                <button type="button" onClick={remove} className={`${textLink} min-h-11`}>
                  Remove
                </button>
              </div>
            </div>
          </div>
        ) : (
          <label className={`${pickClass} flex flex-col items-center gap-1.5 rounded-xl px-4 py-6 text-center text-sm`}>
            <Camera className="h-7 w-7 text-[#1D4E89]" aria-hidden="true" />
            <span className="font-semibold text-[#142B50]">Take or choose a photo</span>
            <span className="text-[#5B6B82]">JPEG, PNG or WebP. Avoid faces and personal details.</span>
            {input}
          </label>
        )}
      </div>
      {photo.status === "failed" ? (
        <div role="alert" className="mt-2 flex flex-wrap items-center gap-3 text-sm font-medium text-rose-700">
          {photo.message}
          <button type="button" onClick={remove} className={secondaryButton}>
            Continue without a photo
          </button>
        </div>
      ) : null}
    </div>
  );
}
