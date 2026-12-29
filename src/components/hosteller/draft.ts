/** Text of an unfinished report, kept for this browser tab only. */
export interface ReportDraft {
  category: string;
  block: string;
  floor: string;
  room: string;
  title: string;
  description: string;
  priority: string;
}

const keyFor = (userId: string) => `hostelloop-report-draft:${userId}`;

export function readDraft(userId: string): ReportDraft | null {
  try {
    const raw = sessionStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Record<keyof ReportDraft, unknown>>;
    const text = (field: keyof ReportDraft) =>
      typeof value[field] === "string" ? (value[field] as string) : "";
    return {
      category: text("category"),
      block: text("block"),
      floor: text("floor"),
      room: text("room"),
      title: text("title"),
      description: text("description"),
      priority: text("priority") || "MEDIUM",
    };
  } catch {
    return null;
  }
}

export function saveDraft(userId: string, draft: ReportDraft) {
  try {
    sessionStorage.setItem(keyFor(userId), JSON.stringify(draft));
  } catch {
    // Storage can be full or blocked. The form still works without a draft.
  }
}

export function clearDraft(userId: string) {
  try {
    sessionStorage.removeItem(keyFor(userId));
  } catch {
    // Nothing was stored.
  }
}
