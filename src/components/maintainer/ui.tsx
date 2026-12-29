import { AlertCircle } from "lucide-react";

/** How often open screens look for changes made by staff. */
export const REFRESH_MS = 20_000;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89]";

export const primaryButton = `inline-flex min-h-11 items-center justify-center gap-2 transition-[background-color,scale] active:scale-[0.97] motion-reduce:transition-none rounded-xl bg-[#142B50] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1D4E89] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;

export const secondaryButton = `inline-flex min-h-11 items-center justify-center gap-2 transition-[background-color,scale] active:scale-[0.97] motion-reduce:transition-none rounded-xl border border-[#7388A6] bg-white px-5 py-2 text-sm font-semibold text-[#142B50] hover:bg-[#E8EEF8] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;

const NAVY_FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export const lightButton = `inline-flex min-h-12 items-center justify-center gap-2 transition-[background-color,scale] active:scale-[0.97] motion-reduce:transition-none rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#142B50] hover:bg-[#E8EEF8] disabled:cursor-not-allowed disabled:opacity-60 ${NAVY_FOCUS}`;

export const outlineOnNavy = `inline-flex min-h-12 items-center justify-center gap-2 transition-[background-color,scale] active:scale-[0.97] motion-reduce:transition-none rounded-xl border border-white/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60 ${NAVY_FOCUS}`;

export const chipClass = `inline-flex min-h-10 items-center rounded-full border border-[#7388A6] bg-white px-4 text-sm font-medium text-[#142B50] transition-colors hover:border-[#1D4E89] aria-pressed:border-[#142B50] aria-pressed:bg-[#142B50] aria-pressed:text-white ${FOCUS}`;

/** Styles a label that wraps a visually hidden radio input. */
export const choiceClass =
  "relative cursor-pointer rounded-xl border border-[#7388A6] bg-white transition-[background-color,border-color,scale] duration-200 active:scale-[0.97] motion-reduce:transition-none font-medium text-[#142B50] hover:border-[#1D4E89] has-checked:border-[#142B50] has-checked:bg-[#142B50] has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1D4E89]";

export const textLink = `rounded text-sm font-medium text-[#1D4E89] underline underline-offset-2 hover:text-[#142B50] ${FOCUS}`;

export const fieldClass =
  "mt-1.5 block min-h-12 w-full rounded-xl border border-[#7388A6] bg-white px-3 py-2 text-base text-[#0F1E36] sm:text-sm focus:border-[#1D4E89] focus:outline-2 focus:outline-[#1D4E89]/30";

export const labelClass = "block text-sm font-medium text-[#142B50]";

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

export function formatDate(when: string | number): string {
  const date = new Date(when);
  return Number.isNaN(date.getTime()) ? "unknown date" : DATE_FORMAT.format(date);
}

const TIME_FORMAT = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" });

export function formatTime(when: number): string {
  return TIME_FORMAT.format(when);
}

export const cardClass = "rounded-2xl bg-white p-5 ring-1 ring-[#DCE4F0] sm:p-6";

export const headingClass = "text-lg font-bold text-[#142B50]";

/** A tappable phrase that adds editable text to a field. */
export const suggestionClass = `min-h-10 rounded-xl bg-[#E8EEF8] px-3 py-2 text-left text-sm text-[#142B50] transition-colors hover:bg-[#D3DEED] disabled:opacity-60 ${FOCUS}`;
