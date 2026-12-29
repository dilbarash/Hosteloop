import type { ComplaintCategory } from "@/types/hostelloop";
import { HOLD_PREFIX, type WorkChoice } from "./tasks";

export const HOLD_REASONS = [
  "Waiting for spare parts",
  "Room inaccessible",
  "Waiting for student availability",
  "Specialist assistance required",
  "Warden coordination required",
  "Additional equipment required",
  "Other",
] as const;

/** Reminders to tick off. They are only saved as text in the work note. */
export const CHECKS: Record<ComplaintCategory, readonly string[]> = {
  Plumbing: ["Repair completed", "Result checked", "Work area left clean"],
  Electrical: [
    "Work completed by authorised personnel",
    "Required checks recorded",
    "Work area left safe",
  ],
  Internet: ["Connectivity checked", "Reported issue retested", "Result documented"],
  Carpentry: ["Repair completed", "Function checked", "Work area cleared"],
  Cleaning: ["Requested area addressed", "Result inspected", "Follow-up needs recorded"],
  Other: ["Reported issue addressed", "Result checked", "Work notes recorded"],
};

const FIRST_LOOK: Record<ComplaintCategory, string> = {
  Plumbing: "Inspecting the pipes and fittings now.",
  Electrical: "Inspecting the electrical fitting now.",
  Carpentry: "Inspecting the damaged fitting now.",
  Cleaning: "Looking at the area that needs cleaning.",
  Internet: "Checking the connection point now.",
  Other: "Inspecting the reported issue now.",
};

const PROMPTS = ["What I repaired: ", "What I replaced: ", "What I tested: "];

/** True when only the starting prompts are there, with nothing written after them. */
export function onlyPrompts(remarks: string): boolean {
  const written = PROMPTS.reduce((text, p) => text.replaceAll(p.trim(), ""), remarks);
  return remarks.trim().length >= 3 && written.trim().length < 3;
}

/** Starting points to edit. Completed-work ones are left open on purpose. */
export function suggestions(choice: WorkChoice | null, category: ComplaintCategory): string[] {
  if (choice === "complete") return PROMPTS;
  if (choice === "hold") {
    return [
      "The required spare part is currently unavailable.",
      "Access to the room is required to continue.",
      "Please confirm a suitable time for the next visit.",
    ];
  }
  return ["Inspection completed. Repair work has started.", FIRST_LOOK[category]];
}

export interface NoteParts {
  choice: WorkChoice | null;
  remarks: string;
  holdReason: string;
  followUp: string;
  checks: string[];
}

const DAY_FORMAT = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** The exact text that gets saved, including anything added for the maintainer. */
export function composeNote({ choice, remarks, holdReason, followUp, checks }: NoteParts): string {
  const text = remarks.trim();
  if (choice === "hold") {
    const reason = holdReason && holdReason !== "Other" ? `${holdReason}. ` : "";
    const next = followUp
      ? `\nFollow-up planned: ${DAY_FORMAT.format(new Date(`${followUp}T00:00`))}.`
      : "";
    return `${HOLD_PREFIX}${reason}${text}${next}`;
  }
  if (choice === "complete" && checks.length > 0) {
    return `${text}\nChecklist: ${checks.join("; ")}.`;
  }
  return text;
}

/** "2026-12-29" in the maintainer's own timezone. */
export function dayInput(time: number): string {
  const d = new Date(time);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
