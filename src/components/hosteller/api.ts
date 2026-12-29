import type {
  ActivityView,
  AnnouncementView,
  ComplaintDetailView,
  ComplaintView,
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

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", ...init });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ApiError("Couldn't reach the server. Check your connection and try again.", 0);
  }

  const payload = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) {
    if (response.status === 401) {
      // Reloading here would throw away whatever the student was typing.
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

function jsonInit(method: string, body: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

/** Fired once a request finds that the session has ended. */
export const SIGNED_OUT_EVENT = "hosteller:signed-out";

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}

export async function listMyComplaints(signal?: AbortSignal): Promise<ComplaintView[]> {
  const data = await request<{ complaints: ComplaintView[] }>("/api/complaints", { signal });
  return data.complaints;
}

/** Every non-private ticket in the hostel, with other reporters anonymised. */
export async function listHostelComplaints(signal?: AbortSignal): Promise<ComplaintView[]> {
  const data = await request<{ complaints: ComplaintView[] }>("/api/complaints?scope=public", {
    signal,
  });
  return data.complaints;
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
  signal?: AbortSignal
): Promise<ComplaintDetailView> {
  const data = await request<{ complaint: ComplaintDetailView }>(
    `/api/complaints/${encodeURIComponent(id)}`,
    { signal }
  );
  return data.complaint;
}

export async function findDuplicates(
  place: { category: string; block: string; floor: string },
  signal?: AbortSignal
): Promise<ComplaintView[]> {
  const params = new URLSearchParams({ checkDuplicate: "true", ...place });
  const data = await request<{ duplicates: ComplaintView[] }>(`/api/complaints?${params}`, {
    signal,
  });
  return data.duplicates;
}

export function supportComplaint(id: string) {
  return request<{ already_supported: boolean; affected_count: number }>(
    `/api/complaints/${id}/support`,
    { method: "POST" }
  );
}

export async function uploadPhoto(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const data = await request<{ url: string }>("/api/upload", { method: "POST", body });
  return data.url;
}

export interface NewComplaint {
  title: string;
  description: string;
  category: string;
  block: string;
  floor: number;
  room_number: string;
  priority: string;
  photo_url: string | null;
  is_sensitive: boolean;
}

export async function createComplaint(input: NewComplaint): Promise<ComplaintView> {
  const data = await request<{ complaint: ComplaintView }>(
    "/api/complaints",
    jsonInit("POST", input)
  );
  return data.complaint;
}

export async function resolveComplaint(
  id: string,
  body: { version: number; action: "VERIFY_CLOSE" } | { version: number; action: "REOPEN"; reason: string }
): Promise<ComplaintDetailView> {
  const data = await request<{ complaint: ComplaintDetailView }>(
    `/api/complaints/${id}`,
    jsonInit("PATCH", body)
  );
  return data.complaint;
}
