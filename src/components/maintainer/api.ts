import type {
  ActivityView,
  AnnouncementView,
  ComplaintDetailView,
} from "@/types/hostelloop";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const TIMEOUT_MS = 20_000;

/** Status 0 means no answer arrived, so a change may or may not have been saved. */
export async function request<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = TIMEOUT_MS
): Promise<T> {
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (init?.signal?.aborted) cancel();
  init?.signal?.addEventListener("abort", cancel);
  const timer = setTimeout(cancel, timeoutMs);

  let response: Response;
  let payload: T & { error?: string };
  try {
    response = await fetch(url, { cache: "no-store", ...init, signal: controller.signal });
    const text = await response.text();
    try {
      payload = JSON.parse(text) as T & { error?: string };
    } catch {
      if (response.ok) throw new Error("Unreadable answer");
      payload = {} as T & { error?: string };
    }
  } catch (err) {
    if (init?.signal?.aborted) throw err;
    throw new ApiError("Couldn't reach the server. Check your connection and try again.", 0);
  } finally {
    clearTimeout(timer);
    init?.signal?.removeEventListener("abort", cancel);
  }

  if (!response.ok) {
    if (response.status === 401) {
      // Reloading here would throw away whatever the maintainer was typing.
      window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
      throw new ApiError("You've been signed out. Sign in again to continue.", 401);
    }
    throw new ApiError(
      payload.error ?? "The server couldn't complete that request. Try again.",
      response.status
    );
  }
  return payload;
}

export function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

/** Fired once a request finds that the session has ended. */
export const SIGNED_OUT_EVENT = "maintainer:signed-out";

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}

export async function sendMessage(id: string, message: string): Promise<ActivityView> {
  const data = await request<{ activity: ActivityView }>(
    `/api/complaints/${id}/comments`,
    jsonInit("POST", { message })
  );
  return data.activity;
}

export async function listNotices(signal?: AbortSignal): Promise<AnnouncementView[]> {
  const data = await request<{ announcements: AnnouncementView[] }>("/api/announcements", {
    signal,
  });
  // The API returns expired notices too, so drop them here.
  return data.announcements.filter(
    (n) => !n.expires_at || new Date(n.expires_at).getTime() > Date.now()
  );
}

export async function getComplaint(
  id: string,
  userId: string,
  signal?: AbortSignal
): Promise<ComplaintDetailView> {
  const data = await request<{ complaint: ComplaintDetailView }>(
    `/api/complaints/${encodeURIComponent(id)}`,
    { signal }
  );
  if (data.complaint.current_assignee_id !== userId) {
    throw new ApiError("This task is no longer assigned to you.", 403);
  }
  return data.complaint;
}

export async function uploadPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const data = await request<{ url: string }>("/api/upload", { method: "POST", body }, 90_000);
  return data.url;
}

/** True when access is gone, so nothing already loaded should stay on screen. */
export function lostAccess(err: unknown): boolean {
  return err instanceof ApiError && [401, 403, 404].includes(err.status);
}
