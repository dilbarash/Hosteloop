"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import type { AnnouncementAudience, AnnouncementView } from "@/types/hostelloop";
import { EmptyState } from "@/components/shared/EmptyState";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function AnnouncementsManager() {
  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState<AnnouncementAudience>("ALL");
  const [category, setCategory] = useState("General");
  const [pinned, setPinned] = useState(false);
  const [expiresAt, setExpiresAt] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/announcements");
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Failed to load announcements.");
        if (!cancelled) setAnnouncements(payload.announcements ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load announcements.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function createAnnouncement(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          body,
          audience,
          category,
          is_pinned: pinned,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Failed to create announcement.");
      setAnnouncements((current) => [payload.announcement, ...current]);
      setOpen(false);
      setTitle("");
      setBody("");
      setAudience("ALL");
      setCategory("General");
      setPinned(false);
      setExpiresAt("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create announcement.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1C4946] px-3.5 text-xs font-medium text-white hover:bg-[#153835]"
        >
          <Plus className="h-3.5 w-3.5" /> New notice
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3.5 py-2.5 text-xs text-[#722C2C]">{error}</div>
      )}

      {loading ? (
        <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">Loading notices…</div>
      ) : announcements.length === 0 ? (
        <EmptyState
          title="No published notices"
          description="Publish an update for hostellers or staff."
        />
      ) : (
        <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
          {announcements.map((announcement) => (
            <article key={announcement.id} className="px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold tracking-tight text-[#161618]">{announcement.title}</h2>
                {announcement.is_pinned && (
                  <span className="rounded border border-[#E2D8C3] bg-[#F6F2E9] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#72531F]">
                    Pinned
                  </span>
                )}
              </div>
              <p className="mt-1 font-mono text-[11px] text-[#85848A]">
                {announcement.category} · {announcement.audience} · {formatDate(announcement.created_at)}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#3F3F44]">{announcement.body}</p>
              {announcement.expires_at && (
                <p className="mt-2 font-mono text-[10px] text-[#85848A]">
                  Expires {formatDate(announcement.expires_at)}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#161618]/45 p-0 sm:items-center sm:p-4">
          <button type="button" aria-label="Close announcement form" className="absolute inset-0" onClick={() => setOpen(false)} />
          <form onSubmit={createAnnouncement} className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-lg border border-[#E2E0DA] bg-white p-5 sm:rounded-lg">
            <div className="flex items-center justify-between border-b border-[#E2E0DA] pb-3">
              <h2 className="text-base font-semibold tracking-tight text-[#161618]">New notice</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1.5 text-[#5C5C62] hover:bg-[#F0EFEA]" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3.5">
              <label className="block text-xs font-medium text-[#161618]">
                Title
                <input required minLength={3} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-[#E2E0DA] px-3 text-sm font-normal outline-none focus:border-[#1C4946]" />
              </label>
              <label className="block text-xs font-medium text-[#161618]">
                Body
                <textarea required minLength={5} maxLength={3000} value={body} onChange={(event) => setBody(event.target.value)} className="mt-1 min-h-24 w-full rounded-md border border-[#E2E0DA] px-3 py-2 text-sm font-normal outline-none focus:border-[#1C4946]" />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-medium text-[#161618]">
                  Audience
                  <select value={audience} onChange={(event) => setAudience(event.target.value as AnnouncementAudience)} className="mt-1 h-9 w-full rounded-md border border-[#E2E0DA] bg-white px-2.5 text-sm font-normal">
                    <option value="ALL">Everyone</option>
                    <option value="HOSTELLER">Hostellers</option>
                    <option value="MAINTAINER">Maintainers</option>
                    <option value="WARDEN">Wardens</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-[#161618]">
                  Category
                  <input required maxLength={60} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-[#E2E0DA] px-3 text-sm font-normal outline-none focus:border-[#1C4946]" />
                </label>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-[#161618]">
                <input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} className="h-4 w-4 accent-[#1C4946]" />
                Pin notice
              </label>
              <label className="block text-xs font-medium text-[#161618]">
                Expires at <span className="font-normal text-[#85848A]">(optional)</span>
                <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1 h-9 w-full rounded-md border border-[#E2E0DA] px-3 font-mono text-xs font-normal" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E0DA] pt-4">
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-md border border-[#E2E0DA] px-3.5 text-xs font-medium text-[#5C5C62] hover:bg-[#F0EFEA]">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 rounded-md bg-[#1C4946] px-4 text-xs font-medium text-white hover:bg-[#153835] disabled:opacity-60">{saving ? "Publishing…" : "Publish"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
