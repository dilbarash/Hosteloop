import type { WorkChoice } from "./tasks";

/** Holds only what the maintainer typed. Photos and task details are never stored. */
export interface Draft {
  version: number;
  savedAt: number;
  choice: WorkChoice | null;
  remarks: string;
  holdReason: string;
  followUp: string;
  checks: string[];
}

const PREFIX = "hostelloop-maintainer-draft:";

export function canKeepDrafts(): boolean {
  try {
    sessionStorage.setItem(`${PREFIX}test`, "1");
    sessionStorage.removeItem(`${PREFIX}test`);
    return true;
  } catch {
    return false;
  }
}
const MAX_AGE_MS = 24 * 3_600_000;
const keyFor = (userId: string, taskId: string) => `${PREFIX}${userId}:${taskId}`;

export function saveDraft(userId: string, taskId: string, draft: Draft) {
  try {
    sessionStorage.setItem(keyFor(userId, taskId), JSON.stringify(draft));
  } catch {
    // The text is still on screen, so carry on without a backup.
  }
}

export function readDraft(userId: string, taskId: string, now: number): Draft | null {
  try {
    const raw = sessionStorage.getItem(keyFor(userId, taskId));
    const draft = raw ? (JSON.parse(raw) as Draft) : null;
    if (draft && now - draft.savedAt < MAX_AGE_MS && typeof draft.remarks === "string") {
      return draft;
    }
    if (raw) clearDraft(userId, taskId);
  } catch {
    // Unreadable drafts are treated as missing.
  }
  return null;
}

export function clearDraft(userId: string, taskId: string) {
  try {
    sessionStorage.removeItem(keyFor(userId, taskId));
  } catch {
    // Nothing to clear when storage is blocked.
  }
}

/** Removes every draft, or every draft that isn't `exceptUserId`'s. */
export function clearDrafts(exceptUserId?: string) {
  try {
    for (const key of Object.keys(sessionStorage)) {
      const mine = exceptUserId && key.startsWith(`${PREFIX}${exceptUserId}:`);
      if (key.startsWith(PREFIX) && !mine) sessionStorage.removeItem(key);
    }
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
