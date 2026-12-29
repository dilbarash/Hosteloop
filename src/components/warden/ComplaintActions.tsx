"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, MessageSquare, RefreshCw, Send } from "lucide-react";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import type {
  ComplaintDetailView,
  ComplaintPriority,
  MaintainerSummary,
} from "@/types/hostelloop";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function ComplaintActions({ complaintId }: { complaintId: string }) {
  const [complaint, setComplaint] = useState<ComplaintDetailView | null>(null);
  const [maintainers, setMaintainers] = useState<MaintainerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState("");
  const [saving, setSaving] = useState("");
  const [priority, setPriority] = useState<ComplaintPriority>("MEDIUM");
  const [maintainerId, setMaintainerId] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [notes, setNotes] = useState("");
  const [reason, setReason] = useState("");
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [detailResponse, maintainersResponse] = await Promise.all([
          fetch(`/api/complaints/${complaintId}`),
          fetch("/api/maintainers"),
        ]);
        const [detailPayload, maintainersPayload] = await Promise.all([
          detailResponse.json(),
          maintainersResponse.json(),
        ]);
        if (!detailResponse.ok) throw new Error(detailPayload.error || "Failed to load complaint.");
        if (!maintainersResponse.ok) throw new Error(maintainersPayload.error || "Failed to load maintainers.");
        if (cancelled) return;
        const detail = detailPayload.complaint as ComplaintDetailView;
        setComplaint(detail);
        setPriority(detail.priority);
        setMaintainerId(detail.current_assignee_id ?? "");
        setDueAt(toLocalDateTimeInput(detail.due_at));
        setMaintainers(maintainersPayload.maintainers ?? []);
        setError("");
        setConflict("");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load complaint.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [complaintId, reloadKey]);

  async function patch(payload: Record<string, unknown>, actionLabel: string) {
    if (!complaint) return;
    setSaving(actionLabel);
    setError("");
    setConflict("");
    try {
      const response = await fetch(`/api/complaints/${complaintId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: complaint.version, ...payload }),
      });
      const result = await response.json();
      if (response.status === 409) {
        setConflict(result.error || "Another user modified this complaint.");
        return;
      }
      if (!response.ok) throw new Error(result.error || "Action failed.");
      const updated = result.complaint as ComplaintDetailView;
      setComplaint(updated);
      setPriority(updated.priority);
      setMaintainerId(updated.current_assignee_id ?? "");
      setDueAt(toLocalDateTimeInput(updated.due_at));
      setNotes("");
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setSaving("");
    }
  }

  async function handleComment(event: React.FormEvent) {
    event.preventDefault();
    if (!complaint || !commentText.trim()) return;
    setPostingComment(true);
    setError("");
    try {
      const response = await fetch(`/api/complaints/${complaint.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: commentText.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Failed to post comment.");
      setComplaint({
        ...complaint,
        activity: [...complaint.activity, result.activity],
      });
      setCommentText("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post comment.");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleCopyShare() {
    if (!complaint) return;
    const url = `${window.location.origin}/track/${complaint.ticket_code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  if (loading) {
    return <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-sm text-[#5B6B82]">Loading complaint...</div>;
  }

  if (error && !complaint) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load complaint"
        description={error}
        action={<button type="button" onClick={() => void load()} className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white">Reload</button>}
      />
    );
  }

  if (!complaint) return null;

  const dueIso = dueAt ? new Date(dueAt).toISOString() : null;
  const isTerminal = complaint.status === "CLOSED" || complaint.status === "REJECTED";
  const canAcknowledge = complaint.status === "SUBMITTED" || complaint.status === "REOPENED";

  return (
    <div className="space-y-5">
      {conflict && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Conflict detected (409)</p>
              <p className="mt-0.5">{conflict}</p>
            </div>
          </div>
          <button type="button" onClick={() => void load()} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-amber-900 px-3 py-2 font-semibold text-white">
            <RefreshCw className="h-4 w-4" /> Reload
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>
      )}

      <div className="rounded-2xl border border-[#DCE4F0] bg-white p-4 sm:p-5">
        <LifecycleStepper status={complaint.status} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-[#DCE4F0] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#E8EEF8] px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs font-semibold text-[#1D4E89]">{complaint.ticket_code}</p>
                  {complaint.affected_count > 1 && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                      {complaint.affected_count} affected
                    </span>
                  )}
                  {complaint.is_escalated && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                      Escalated
                    </span>
                  )}
                  {complaint.is_sensitive && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                      Sensitive / Private
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-xl font-bold text-[#142B50]">{complaint.title}</h2>
                <p className="mt-2 text-sm text-[#5B6B82]">{complaint.category} • Block {complaint.block}, Floor {complaint.floor}, Room {complaint.room_number}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
                {!complaint.is_sensitive && (
                  <button
                    type="button"
                    onClick={() => void handleCopyShare()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C6D4EC] px-2.5 py-1 text-xs font-semibold text-[#142B50] hover:bg-[#E8EEF8]"
                  >
                    {copiedShare ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedShare ? "Copied" : "Share"}
                  </button>
                )}
              </div>
            </div>
            <div className="space-y-4 px-4 py-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">Description</p>
                <p className="mt-2 text-sm leading-6 text-[#24364F]">{complaint.description}</p>
              </div>

              {complaint.resolution_remarks && (
                <div className="rounded-xl border border-purple-200 bg-purple-50 p-3 text-sm text-purple-950">
                  <p className="text-xs font-semibold uppercase tracking-wide text-purple-800">Resolution remarks</p>
                  <p className="mt-1">{complaint.resolution_remarks}</p>
                </div>
              )}

              {complaint.escalation_reason && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                  <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">Escalation reason</p>
                  <p className="mt-1">{complaint.escalation_reason}</p>
                </div>
              )}

              {complaint.reopen_reason && (
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-950">
                  <p className="text-xs font-semibold uppercase tracking-wide text-orange-800">Student reopen reason</p>
                  <p className="mt-1">{complaint.reopen_reason}</p>
                </div>
              )}

              {complaint.rejection_reason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                  <p className="text-xs font-semibold uppercase tracking-wide text-rose-800">Rejection reason</p>
                  <p className="mt-1">{complaint.rejection_reason}</p>
                </div>
              )}

              {complaint.force_close_reason && (
                <div className="rounded-xl border border-[#C6D4EC] bg-[#E8EEF8] p-3 text-sm text-[#142B50]">
                  <p className="text-xs font-semibold uppercase tracking-wide">Force close override reason</p>
                  <p className="mt-1">{complaint.force_close_reason}</p>
                </div>
              )}

              {complaint.photo_url && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">Uploaded photo</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={complaint.photo_url} alt={`Photo for ${complaint.ticket_code}`} className="max-h-96 w-full rounded-xl object-contain ring-1 ring-[#DCE4F0]" />
                </div>
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
            <h3 className="font-semibold text-[#142B50]">Reporter information</h3>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-[#5B6B82]">Reporter</dt><dd className="mt-1 font-medium text-[#24364F]">{complaint.reporter_name}</dd></div>
              <div><dt className="text-xs text-[#5B6B82]">Location</dt><dd className="mt-1 font-medium text-[#24364F]">Block {complaint.block} • Floor {complaint.floor} • {complaint.room_number}</dd></div>
              {complaint.assignee_name && <div><dt className="text-xs text-[#5B6B82]">Current maintainer</dt><dd className="mt-1 font-medium text-[#24364F]">{complaint.assignee_name}</dd></div>}
              {complaint.due_at && <div><dt className="text-xs text-[#5B6B82]">Due date</dt><dd className="mt-1 font-medium text-[#24364F]">{formatDate(complaint.due_at)}</dd></div>}
            </dl>
          </section>

          {complaint.task_updates.length > 0 && (
            <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
              <h3 className="font-semibold text-[#142B50]">Maintainer updates</h3>
              <div className="mt-3 space-y-3">
                {complaint.task_updates.map((u) => (
                  <div key={u.id} className="rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={u.status_after} />
                      <span className="text-xs text-[#5B6B82]">{u.author_name} • {formatDate(u.created_at)}</span>
                    </div>
                    <p className="mt-2 text-[#24364F]">{u.remarks}</p>
                    {u.photo_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={u.photo_url} alt="Repair update photo" className="mt-2 max-h-48 rounded-lg border border-[#DCE4F0] object-contain" />
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
            <h3 className="font-semibold text-[#142B50]">Complaint activity</h3>
            {complaint.activity.length === 0 ? (
              <p className="mt-3 text-sm text-[#5B6B82]">No activity recorded.</p>
            ) : (
              <ol className="mt-4 space-y-4">
                {complaint.activity.map((item) => (
                  <li key={item.id} className="border-l-2 border-[#C6D4EC] pl-4">
                    <p className="text-sm font-medium text-[#24364F]">{item.message}</p>
                    <p className="mt-1 text-xs text-[#5B6B82]">{item.actor_name} • {formatDate(item.created_at)}</p>
                  </li>
                ))}
              </ol>
            )}

            <form onSubmit={handleComment} className="mt-5 flex flex-col gap-2 border-t border-[#E8EEF8] pt-4 sm:flex-row">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Post an update or comment..."
                className="h-10 flex-1 rounded-lg border border-[#C7D5E8] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={postingComment || !commentText.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                <MessageSquare className="h-4 w-4" />
                {postingComment ? "Posting..." : <Send className="h-3.5 w-3.5" />}
              </button>
            </form>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-2xl border border-[#DCE4F0] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-[#142B50]">Warden Actions</h3>
              <span className="font-mono text-[11px] text-[#5B6B82]">v{complaint.version}</span>
            </div>
            <div className="mt-4 space-y-5">
              <div>
                <label className="text-xs font-semibold text-[#5B6B82]">Priority</label>
                <div className="mt-2 flex gap-2">
                  {(["LOW", "MEDIUM", "HIGH"] as ComplaintPriority[]).map((value) => (
                    <button key={value} type="button" onClick={() => setPriority(value)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${priority === value ? "bg-[#142B50] text-white" : "border border-[#DCE4F0] text-[#5B6B82]"}`}>{value}</button>
                  ))}
                </div>
                {canAcknowledge ? (
                  <button type="button" disabled={Boolean(saving)} onClick={() => void patch({ action: "ACKNOWLEDGE", priority }, "acknowledge")} className="mt-3 w-full rounded-lg bg-[#1D4E89] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
                    {saving === "acknowledge" ? "Saving..." : "Acknowledge & set priority"}
                  </button>
                ) : (
                  <button type="button" disabled={isTerminal || Boolean(saving)} onClick={() => void patch({ action: "UPDATE_PRIORITY", priority }, "priority")} className="mt-3 w-full rounded-lg border border-[#1D4E89] bg-[#E8EEF8] px-3 py-2 text-sm font-semibold text-[#142B50] disabled:cursor-not-allowed disabled:opacity-50">
                    {saving === "priority" ? "Saving..." : "Update priority"}
                  </button>
                )}
              </div>

              <div className="border-t border-[#E8EEF8] pt-4">
                <label className="text-xs font-semibold text-[#5B6B82]" htmlFor="maintainer">Service team / maintainer</label>
                <select id="maintainer" value={maintainerId} onChange={(event) => setMaintainerId(event.target.value)} disabled={isTerminal} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 text-sm disabled:bg-slate-50">
                  <option value="">Select maintainer</option>
                  {maintainers.map((m) => (
                    <option key={m.id} value={m.id}>{m.full_name}{m.department ? ` • ${m.department}` : ""}</option>
                  ))}
                </select>
                <label className="mt-3 block text-xs font-semibold text-[#5B6B82]" htmlFor="due">Due date and time</label>
                <input id="due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} disabled={isTerminal} className="mt-2 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 text-sm disabled:bg-slate-50" />
                <label className="mt-3 block text-xs font-semibold text-[#5B6B82]" htmlFor="assignment-notes">Assignment notes</label>
                <textarea id="assignment-notes" value={notes} onChange={(event) => setNotes(event.target.value)} disabled={isTerminal} className="mt-2 min-h-20 w-full rounded-lg border border-[#C7D5E8] px-3 py-2 text-sm disabled:bg-slate-50" />
                <button type="button" disabled={isTerminal || !maintainerId || Boolean(saving)} onClick={() => void patch({ action: complaint.current_assignee_id ? "REASSIGN" : "ASSIGN", maintainer_id: maintainerId, due_at: dueIso, notes }, "assign")} className="mt-3 w-full rounded-lg bg-[#142B50] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">
                  {saving === "assign" ? "Saving..." : complaint.current_assignee_id ? "Reassign" : "Assign"}
                </button>
              </div>

              <div className="border-t border-[#E8EEF8] pt-4">
                <label className="text-xs font-semibold text-[#5B6B82]" htmlFor="action-reason">Reason / escalation note</label>
                <textarea id="action-reason" value={reason} onChange={(event) => setReason(event.target.value)} disabled={isTerminal} className="mt-2 min-h-20 w-full rounded-lg border border-[#C7D5E8] px-3 py-2 text-sm disabled:bg-slate-50" placeholder="Required for escalation, rejection or override (min 5 chars for reject/override)" />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" disabled={isTerminal || reason.trim().length < 3 || Boolean(saving)} onClick={() => void patch({ action: "ESCALATE", reason }, "escalate")} className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 disabled:cursor-not-allowed disabled:opacity-50">Escalate</button>
                  <button type="button" disabled={isTerminal || reason.trim().length < 5 || Boolean(saving)} onClick={() => void patch({ action: "REJECT", reason }, "reject")} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 disabled:cursor-not-allowed disabled:opacity-50">Reject invalid / spam</button>
                </div>
                <button
                  type="button"
                  disabled={complaint.status !== "AWAITING_VERIFICATION" || reason.trim().length < 5 || Boolean(saving)}
                  onClick={() => void patch({ action: "FORCE_CLOSE", reason }, "force-close")}
                  className="mt-2 w-full rounded-lg border border-[#142B50] px-3 py-2 text-xs font-semibold text-[#142B50] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving === "force-close" ? "Saving..." : "Admin Override: Force Close"}
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
