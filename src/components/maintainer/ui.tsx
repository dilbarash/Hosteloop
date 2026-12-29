import { AlertCircle } from "lucide-react";

/** How often open screens look for changes made by staff. */
export const REFRESH_MS = 20_000;

const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1C4946]";

export const primaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#1C4946] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#153835] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

export const secondaryButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-[#E2E0DA] bg-white px-4 py-2 text-sm font-medium text-[#161618] transition-colors hover:bg-[#F0EFEA] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

const DARK_FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

export const lightButton = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-[#161618] transition-colors hover:bg-[#F0EFEA] disabled:cursor-not-allowed disabled:opacity-50 ${DARK_FOCUS}`;

export const outlineOnNavy = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-white/30 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50 ${DARK_FOCUS}`;

export const chipClass = `inline-flex min-h-9 items-center rounded-md border border-[#E2E0DA] bg-white px-3 text-xs font-medium text-[#5C5C62] transition-colors hover:bg-[#F0EFEA] hover:text-[#161618] aria-pressed:border-[#1C4946] aria-pressed:bg-[#1C4946] aria-pressed:text-white ${FOCUS}`;

/** Styles a label that wraps a visually hidden radio input. */
export const choiceClass =
  "relative cursor-pointer rounded-md border border-[#E2E0DA] bg-white font-medium text-[#161618] transition-colors hover:bg-[#F0EFEA] has-checked:border-[#1C4946] has-checked:bg-[#1C4946] has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-[#1C4946]";

export const textLink = `rounded text-xs font-medium text-[#1C4946] underline underline-offset-2 hover:text-[#153835] ${FOCUS}`;

export const fieldClass =
  "mt-1.5 block min-h-11 w-full rounded-md border border-[#E2E0DA] bg-white px-3 py-2 text-sm text-[#161618] placeholder:text-[#85848A] outline-none focus:border-[#1C4946] focus:ring-2 focus:ring-[#1C4946]/15";

export const labelClass = "block text-xs font-medium text-[#161618]";

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3 py-2.5 text-xs text-[#722C2C]"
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

export const cardClass = "rounded-lg border border-[#E2E0DA] bg-white p-4 sm:p-5";

export const headingClass = "text-sm font-semibold uppercase tracking-wider text-[#5C5C62]";

/** A tappable phrase that adds editable text to a field. */
export const suggestionClass = `min-h-9 rounded-md border border-[#E2E0DA] bg-[#F6F5F1] px-2.5 py-1.5 text-left text-xs font-medium text-[#161618] transition-colors hover:bg-[#F0EFEA] disabled:opacity-60 ${FOCUS}`;
