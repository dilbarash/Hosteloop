"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Plus, X } from "lucide-react";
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
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [reloadKey]);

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
    <div className="space-y-5">
      <div className="flex justify-end">
        <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-[#142B50] px-4 py-2.5 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" /> New Announcement
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">Loading announcements...</div>
      ) : announcements.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No published announcements"
          description="Create an announcement to share an update with the hostel community."
        />
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <article key={announcement.id} className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#142B50]">{announcement.title}</h2>
                    {announcement.is_pinned && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Pinned</span>}
                  </div>
                  <p className="mt-1 text-xs text-[#5B6B82]">{announcement.category} • {announcement.audience} • {formatDate(announcement.created_at)}</p>
                </div>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#24364F]">{announcement.body}</p>
              {announcement.expires_at && <p className="mt-3 text-xs text-[#5B6B82]">Expires {formatDate(announcement.expires_at)}</p>}
            </article>
          ))}
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1E36]/50 p-0 sm:items-center sm:p-4">
          <button type="button" aria-label="Close announcement form" className="absolute inset-0" onClick={() => setOpen(false)} />
          <form onSubmit={createAnnouncement} className="relative z-10 max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#142B50]">New Announcement</h2>
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-[#5B6B82] hover:bg-[#E8EEF8]" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 space-y-4">
              <label className="block text-sm font-semibold text-[#24364F]">
                Title
                <input required minLength={3} maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 font-normal" />
              </label>
              <label className="block text-sm font-semibold text-[#24364F]">
                Body
                <textarea required minLength={5} maxLength={3000} value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 min-h-28 w-full rounded-lg border border-[#C7D5E8] px-3 py-2 font-normal" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-[#24364F]">
                  Audience
                  <select value={audience} onChange={(event) => setAudience(event.target.value as AnnouncementAudience)} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 font-normal">
                    <option value="ALL">Everyone</option>
                    <option value="HOSTELLER">Hostellers</option>
                    <option value="MAINTAINER">Maintainers</option>
                    <option value="WARDEN">Wardens</option>
                  </select>
                </label>
                <label className="block text-sm font-semibold text-[#24364F]">
                  Category
                  <input required maxLength={60} value={category} onChange={(event) => setCategory(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 font-normal" />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#24364F]">
                <input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} className="h-4 w-4" />
                Pin announcement
              </label>
              <label className="block text-sm font-semibold text-[#24364F]">
                Expires at (optional)
                <input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 font-normal" />
              </label>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-sm font-semibold text-[#5B6B82]">Cancel</button>
              <button type="submit" disabled={saving} className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Publishing..." : "Publish"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
