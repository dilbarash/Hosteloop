"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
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
    return <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-xs text-[#5C5C62]">Loading ticket…</div>;
  }

  if (error && !complaint) {
    return (
      <EmptyState
        title="Unable to load ticket"
        description={error}
        action={<button type="button" onClick={() => void load()} className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white">Reload</button>}
      />
    );
  }

  if (!complaint) return null;

  const dueIso = dueAt ? new Date(dueAt).toISOString() : null;
  const isTerminal = complaint.status === "CLOSED" || complaint.status === "REJECTED";
  const canAcknowledge = complaint.status === "SUBMITTED" || complaint.status === "REOPENED";

  return (
    <div className="space-y-4">
      {conflict && (
        <div className="flex flex-col gap-2 rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] p-3.5 text-xs text-[#5C4415] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold">Conflict detected (409)</p>
            <p className="mt-0.5">{conflict}</p>
          </div>
          <button type="button" onClick={() => void load()} className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#735017] px-3 text-xs font-medium text-white">
            <RefreshCw className="h-3.5 w-3.5" /> Reload
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3.5 py-2.5 text-xs text-[#722C2C]">{error}</div>
      )}

      <div className="rounded-lg border border-[#E2E0DA] bg-white p-4">
        <LifecycleStepper status={complaint.status} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <section className="rounded-lg border border-[#E2E0DA] bg-white">
            <div className="flex flex-col gap-3 border-b border-[#E2E0DA] px-4 py-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-mono text-xs font-semibold text-[#1C4946]">{complaint.ticket_code}</p>
                  <span className="font-mono text-[11px] text-[#5C5C62]">{complaint.affected_count} affected</span>
                  {complaint.is_escalated && (
                    <span className="rounded border border-[#E3CCCC] bg-[#F7EDED] px-1.5 py-0.5 text-[10px] font-medium text-[#722C2C]">
                      Escalated
                    </span>
                  )}
                  {complaint.is_sensitive && (
                    <span className="rounded border border-[#E3CCCC] bg-[#F7EDED] px-1.5 py-0.5 text-[10px] font-medium text-[#722C2C]">
                      Private
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[#161618]">{complaint.title}</h2>
                <p className="mt-1 font-mono text-[11px] text-[#85848A]">
                  {complaint.category} · {complaint.block} · F{complaint.floor} · {complaint.room_number}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <StatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
                {!complaint.is_sensitive && (
                  <button
                    type="button"
                    onClick={() => void handleCopyShare()}
                    className="inline-flex h-6 items-center gap-1 rounded-md border border-[#E2E0DA] px-2 text-[11px] font-medium text-[#161618] hover:bg-[#F0EFEA]"
                  >
                    {copiedShare ? <Check className="h-3 w-3 text-[#2F6A4F]" /> : <Copy className="h-3 w-3 text-[#85848A]" />}
                    {copiedShare ? "Copied" : "Share"}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-4 px-4 py-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">Description</p>
                <p className="mt-1.5 text-sm leading-6 text-[#161618]">{complaint.description}</p>
              </div>

              {complaint.resolution_remarks && (
                <div className="rounded-md border border-[#C5D6D4] border-l-2 border-l-[#1C4946] bg-[#EBF1F0] p-3 text-sm">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#1C4946]">Resolution remarks</p>
                  <p className="mt-1 text-[#161618]">{complaint.resolution_remarks}</p>
                </div>
              )}

              {complaint.escalation_reason && (
                <div className="rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] p-3 text-sm text-[#5C4415]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider">Escalation reason</p>
                  <p className="mt-1">{complaint.escalation_reason}</p>
                </div>
              )}

              {complaint.reopen_reason && (
                <div className="rounded-md border border-[#E5CEC3] border-l-2 border-l-[#A8512A] bg-[#F8EFEA] p-3 text-sm text-[#833E1E]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider">Reopen reason</p>
                  <p className="mt-1">{complaint.reopen_reason}</p>
                </div>
              )}

              {complaint.rejection_reason && (
                <div className="rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] p-3 text-sm text-[#722C2C]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider">Rejection reason</p>
                  <p className="mt-1">{complaint.rejection_reason}</p>
                </div>
              )}

              {complaint.force_close_reason && (
                <div className="rounded-md border border-[#E2E0DA] border-l-2 border-l-[#161618] bg-[#F6F5F1] p-3 text-sm text-[#161618]">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#5C5C62]">Force close reason</p>
                  <p className="mt-1">{complaint.force_close_reason}</p>
                </div>
              )}

              {complaint.photo_url && (
                <div>
                  <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">Uploaded photo</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={complaint.photo_url} alt={`Photo for ${complaint.ticket_code}`} className="max-h-80 w-full rounded-md border border-[#E2E0DA] object-contain" />
                </div>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-[#E2E0DA] bg-white p-4">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">Details</h3>
            <dl className="mt-2.5 grid gap-3 text-xs sm:grid-cols-2">
              <div><dt className="text-[#85848A]">Reporter</dt><dd className="mt-0.5 font-medium text-[#161618]">{complaint.reporter_name}</dd></div>
              <div><dt className="text-[#85848A]">Location</dt><dd className="mt-0.5 font-mono font-medium text-[#161618]">{complaint.block} · F{complaint.floor} · {complaint.room_number}</dd></div>
              {complaint.assignee_name && <div><dt className="text-[#85848A]">Maintainer</dt><dd className="mt-0.5 font-medium text-[#161618]">{complaint.assignee_name}</dd></div>}
              {complaint.due_at && <div><dt className="text-[#85848A]">Due</dt><dd className="mt-0.5 font-mono font-medium text-[#161618]">{formatDate(complaint.due_at)}</dd></div>}
            </dl>
          </section>

          {complaint.task_updates.length > 0 && (
            <section className="rounded-lg border border-[#E2E0DA] bg-white p-4">
              <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">Maintainer updates</h3>
              <div className="mt-2.5 divide-y divide-[#E2E0DA]">
                {complaint.task_updates.map((u) => (
                  <div key={u.id} className="py-3 text-sm first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={u.status_after} />
                      <span className="font-mono text-[10px] text-[#85848A]">{u.author_name} · {formatDate(u.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-[#161618]">{u.remarks}</p>
                    {u.photo_url && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={u.photo_url} alt="Repair update photo" className="mt-2 max-h-44 rounded-md border border-[#E2E0DA] object-contain" />
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-lg border border-[#E2E0DA] bg-white p-4">
            <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">Activity</h3>
            {complaint.activity.length === 0 ? (
              <p className="mt-2 text-xs text-[#5C5C62]">No activity recorded.</p>
            ) : (
              <ol className="mt-2.5 divide-y divide-[#E2E0DA]">
                {complaint.activity.map((item) => (
                  <li key={item.id} className="py-2.5 first:pt-0">
                    <p className="text-sm text-[#161618]">{item.message}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-[#85848A]">{item.actor_name} · {formatDate(item.created_at)}</p>
                  </li>
                ))}
              </ol>
            )}

            <form onSubmit={handleComment} className="mt-4 flex flex-col gap-2 border-t border-[#E2E0DA] pt-3 sm:flex-row">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Add comment…"
                className="h-9 flex-1 rounded-md border border-[#E2E0DA] px-3 text-sm outline-none focus:border-[#1C4946]"
              />
              <button
                type="submit"
                disabled={postingComment || !commentText.trim()}
                className="h-9 shrink-0 rounded-md bg-[#161618] px-4 text-xs font-medium text-white hover:bg-[#2B2B2F] disabled:opacity-50"
              >
                {postingComment ? "Posting…" : "Post"}
              </button>
            </form>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-[#E2E0DA] bg-white p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[#E2E0DA] pb-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">Actions</h3>
              <span className="font-mono text-[10px] text-[#85848A]">v{complaint.version}</span>
            </div>
            <div className="mt-4 space-y-5">
              <div>
                <label className="text-[11px] font-medium text-[#5C5C62]">Priority</label>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {(["LOW", "MEDIUM", "HIGH"] as ComplaintPriority[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setPriority(value)}
                      className={`h-8 rounded-md border text-[11px] font-medium transition-colors ${
                        priority === value
                          ? "border-[#1C4946] bg-[#1C4946] text-white"
                          : "border-[#E2E0DA] text-[#5C5C62] hover:bg-[#F0EFEA]"
                      }`}
                    >
                      {value}
                    </button>
                  ))}
                </div>
                {canAcknowledge ? (
                  <button
                    type="button"
                    disabled={Boolean(saving)}
                    onClick={() => void patch({ action: "ACKNOWLEDGE", priority }, "acknowledge")}
                    className="mt-2.5 h-9 w-full rounded-md bg-[#1C4946] px-3 text-xs font-medium text-white hover:bg-[#153835] disabled:opacity-60"
                  >
                    {saving === "acknowledge" ? "Saving…" : "Acknowledge & set priority"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isTerminal || Boolean(saving)}
                    onClick={() => void patch({ action: "UPDATE_PRIORITY", priority }, "priority")}
                    className="mt-2.5 h-9 w-full rounded-md border border-[#C5D6D4] bg-[#EBF1F0] px-3 text-xs font-medium text-[#1C4946] hover:bg-[#dfeae8] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving === "priority" ? "Saving…" : "Update priority"}
                  </button>
                )}
              </div>

              <div className="border-t border-[#E2E0DA] pt-4">
                <label className="text-[11px] font-medium text-[#5C5C62]" htmlFor="maintainer">Maintainer</label>
                <select id="maintainer" value={maintainerId} onChange={(event) => setMaintainerId(event.target.value)} disabled={isTerminal} className="mt-1.5 h-9 w-full rounded-md border border-[#E2E0DA] bg-white px-2.5 text-xs disabled:bg-[#F6F5F1]">
                  <option value="">Select maintainer</option>
                  {maintainers.map((m) => (
                    <option key={m.id} value={m.id}>{m.full_name}{m.department ? ` · ${m.department}` : ""}</option>
                  ))}
                </select>
                <label className="mt-3 block text-[11px] font-medium text-[#5C5C62]" htmlFor="due">Due date</label>
                <input id="due" type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} disabled={isTerminal} className="mt-1.5 h-9 w-full rounded-md border border-[#E2E0DA] px-2.5 font-mono text-xs disabled:bg-[#F6F5F1]" />
                <label className="mt-3 block text-[11px] font-medium text-[#5C5C62]" htmlFor="assignment-notes">Notes</label>
                <textarea id="assignment-notes" value={notes} onChange={(event) => setNotes(event.target.value)} disabled={isTerminal} className="mt-1.5 min-h-16 w-full rounded-md border border-[#E2E0DA] px-2.5 py-2 text-xs disabled:bg-[#F6F5F1]" />
                <button
                  type="button"
                  disabled={isTerminal || !maintainerId || Boolean(saving)}
                  onClick={() => void patch({ action: complaint.current_assignee_id ? "REASSIGN" : "ASSIGN", maintainer_id: maintainerId, due_at: dueIso, notes }, "assign")}
                  className="mt-2.5 h-9 w-full rounded-md bg-[#161618] px-3 text-xs font-medium text-white hover:bg-[#2B2B2F] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving === "assign" ? "Saving…" : complaint.current_assignee_id ? "Reassign" : "Assign"}
                </button>
              </div>

              <div className="border-t border-[#E2E0DA] pt-4">
                <label className="text-[11px] font-medium text-[#5C5C62]" htmlFor="action-reason">Reason</label>
                <textarea id="action-reason" value={reason} onChange={(event) => setReason(event.target.value)} disabled={isTerminal} className="mt-1.5 min-h-16 w-full rounded-md border border-[#E2E0DA] px-2.5 py-2 text-xs disabled:bg-[#F6F5F1]" placeholder="Required for escalate, reject, or force close" />
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={isTerminal || reason.trim().length < 3 || Boolean(saving)}
                    onClick={() => void patch({ action: "ESCALATE", reason }, "escalate")}
                    className="h-8 rounded-md border border-[#E4D7BE] bg-[#F7F3EA] px-2 text-xs font-medium text-[#735017] hover:bg-[#efe7d7] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Escalate
                  </button>
                  <button
                    type="button"
                    disabled={isTerminal || reason.trim().length < 5 || Boolean(saving)}
                    onClick={() => void patch({ action: "REJECT", reason }, "reject")}
                    className="h-8 rounded-md border border-[#E3CCCC] bg-[#F7EDED] px-2 text-xs font-medium text-[#722C2C] hover:bg-[#efe0e0] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
                <button
                  type="button"
                  disabled={complaint.status !== "AWAITING_VERIFICATION" || reason.trim().length < 5 || Boolean(saving)}
                  onClick={() => void patch({ action: "FORCE_CLOSE", reason }, "force-close")}
                  className="mt-2 h-8 w-full rounded-md border border-[#E2E0DA] bg-white px-3 text-xs font-medium text-[#161618] hover:bg-[#F0EFEA] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving === "force-close" ? "Closing…" : "Force close"}
                </button>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
