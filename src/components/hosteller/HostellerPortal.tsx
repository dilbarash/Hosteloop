"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Copy,
  Check,
  ExternalLink,
  ImagePlus,
  Loader2,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  ACTIVE_COMPLAINT_STATUSES,
  COMPLAINT_CATEGORIES,
  HOSTEL_BLOCKS,
  MAX_ACTIVE_COMPLAINTS_PER_STUDENT,
  PRIORITIES,
} from "@/lib/constants";
import type {
  AnnouncementView,
  ComplaintCategory,
  ComplaintDetailView,
  ComplaintPriority,
  ComplaintView,
  PublicUser,
} from "@/types/hostelloop";

type Tab = "MINE" | "CAMPUS" | "ANNOUNCEMENTS";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function formatShortDate(iso: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

interface HostellerPortalProps {
  user: PublicUser;
}

export function HostellerPortal({ user }: HostellerPortalProps) {
  const [tab, setTab] = useState<Tab>("MINE");
  const [myComplaints, setMyComplaints] = useState<ComplaintView[]>([]);
  const [campusComplaints, setCampusComplaints] = useState<ComplaintView[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [supportingId, setSupportingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Create complaint modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ComplaintCategory>("Plumbing");
  const [block, setBlock] = useState(user.block ?? "A");
  const [floor, setFloor] = useState(
    user.floor !== null && user.floor !== undefined ? String(user.floor) : "3"
  );
  const [roomNumber, setRoomNumber] = useState(user.room_number ?? "A-304");
  const [priority, setPriority] = useState<ComplaintPriority>("MEDIUM");
  const [isSensitive, setIsSensitive] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [createError, setCreateError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [duplicates, setDuplicates] = useState<ComplaintView[]>([]);
  const [checkingDuplicates, setCheckingDuplicates] = useState(false);

  // Detail modal state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ComplaintDetailView | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [conflictMsg, setConflictMsg] = useState("");
  const [actionSaving, setActionSaving] = useState("");
  const [reopenReason, setReopenReason] = useState("");
  const [verifyNote, setVerifyNote] = useState("");
  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3500);
  }, []);

  const [reloadKey, setReloadKey] = useState(0);

  const loadAll = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        const [mineRes, campusRes, annRes] = await Promise.all([
          fetch("/api/complaints"),
          fetch("/api/complaints?scope=public"),
          fetch("/api/announcements"),
        ]);
        const [mineData, campusData, annData] = await Promise.all([
          mineRes.json(),
          campusRes.json(),
          annRes.json(),
        ]);
        if (!mineRes.ok) throw new Error(mineData.error || "Failed to load your complaints.");
        if (!campusRes.ok) throw new Error(campusData.error || "Failed to load campus issues.");
        if (!annRes.ok) throw new Error(annData.error || "Failed to load announcements.");
        if (cancelled) return;
        setMyComplaints(mineData.complaints ?? []);
        setCampusComplaints(campusData.complaints ?? []);
        setAnnouncements(annData.announcements ?? []);
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load portal data.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Live duplicate check while creating a complaint
  useEffect(() => {
    const parsedFloor = Number(floor);
    const shouldCheck =
      createOpen &&
      !isSensitive &&
      Boolean(block.trim()) &&
      floor !== "" &&
      Number.isInteger(parsedFloor) &&
      parsedFloor >= 0 &&
      parsedFloor <= 20;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!shouldCheck) {
        if (!cancelled) setDuplicates([]);
        return;
      }
      setCheckingDuplicates(true);
      try {
        const params = new URLSearchParams({
          checkDuplicate: "true",
          category,
          block: block.trim(),
          floor: String(parsedFloor),
        });
        const res = await fetch(`/api/complaints?${params.toString()}`);
        const payload = await res.json();
        if (!cancelled && res.ok) {
          setDuplicates(payload.duplicates ?? []);
        }
      } catch {
        // Non-blocking duplicate lookup
      } finally {
        if (!cancelled) setCheckingDuplicates(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [createOpen, category, block, floor, isSensitive]);

  const loadDetail = useCallback(async (id: string) => {
    setSelectedId(id);
    setDetailLoading(true);
    setDetailError("");
    setConflictMsg("");
    setReopenReason("");
    setVerifyNote("");
    try {
      const res = await fetch(`/api/complaints/${id}`);
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || "Failed to load complaint details.");
      setDetail(payload.complaint as ComplaintDetailView);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : "Failed to load complaint details.");
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const activeCount = useMemo(
    () =>
      myComplaints.filter((c) => ACTIVE_COMPLAINT_STATUSES.includes(c.status))
        .length,
    [myComplaints]
  );

  const awaitingCount = useMemo(
    () => myComplaints.filter((c) => c.status === "AWAITING_VERIFICATION").length,
    [myComplaints]
  );

  const closedCount = useMemo(
    () => myComplaints.filter((c) => c.status === "CLOSED").length,
    [myComplaints]
  );

  const filteredMine = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myComplaints.filter((c) => {
      if (statusFilter && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.ticket_code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.room_number.toLowerCase().includes(q)
      );
    });
  }, [myComplaints, search, statusFilter]);

  const openCampusIssues = useMemo(() => {
    const q = search.trim().toLowerCase();
    return campusComplaints.filter((c) => {
      if (!ACTIVE_COMPLAINT_STATUSES.includes(c.status)) return false;
      if (c.is_sensitive) return false;
      if (!q) return true;
      return (
        c.ticket_code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        `block ${c.block}`.toLowerCase().includes(q)
      );
    });
  }, [campusComplaints, search]);

  async function handleCopyShareLink(ticketCode: string) {
    const url = `${window.location.origin}/track/${ticketCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(ticketCode);
      showToast(`Share link copied for ${ticketCode}`);
      window.setTimeout(() => {
        setCopiedCode((curr) => (curr === ticketCode ? null : curr));
      }, 2000);
    } catch {
      showToast(`Share link: /track/${ticketCode}`);
    }
  }

  async function handleSupport(complaintId: string) {
    setSupportingId(complaintId);
    try {
      const res = await fetch(`/api/complaints/${complaintId}/support`, {
        method: "POST",
      });
      const payload = await res.json();
      if (!res.ok) {
        showToast(payload.error || "Unable to add support.");
        return;
      }
      const nextCount = payload.affected_count as number;
      setDuplicates((curr) =>
        curr.map((d) =>
          d.id === complaintId
            ? { ...d, affected_count: nextCount, has_supported: true }
            : d
        )
      );
      setCampusComplaints((curr) =>
        curr.map((c) =>
          c.id === complaintId
            ? { ...c, affected_count: nextCount, has_supported: true }
            : c
        )
      );
      setMyComplaints((curr) =>
        curr.map((c) =>
          c.id === complaintId
            ? { ...c, affected_count: nextCount, has_supported: true }
            : c
        )
      );
      if (detail && detail.id === complaintId) {
        setDetail({ ...detail, affected_count: nextCount, has_supported: true });
      }
      showToast(
        payload.already_supported
          ? "You have already supported this issue."
          : "Added +1 affected resident to this ticket."
      );
    } catch {
      showToast("Network error while supporting issue.");
    } finally {
      setSupportingId(null);
    }
  }

  async function handlePhotoUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setCreateError("");
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const payload = await res.json();
      if (!res.ok) {
        setCreateError(payload.error || "Photo upload failed.");
        return;
      }
      setPhotoUrl(payload.url as string);
    } catch {
      setCreateError("Network error during photo upload.");
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  }

  async function handleCreateSubmit(event: React.FormEvent) {
    event.preventDefault();
    setCreateError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          category,
          block,
          floor: Number(floor),
          room_number: roomNumber,
          priority,
          photo_url: photoUrl,
          is_sensitive: isSensitive,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setCreateError(payload.error || "Failed to submit complaint.");
        return;
      }
      const created = payload.complaint as ComplaintView;
      setMyComplaints((curr) => [created, ...curr]);
      if (!created.is_sensitive) {
        setCampusComplaints((curr) => [created, ...curr]);
      }
      setCreateOpen(false);
      setTitle("");
      setDescription("");
      setPhotoUrl(null);
      setIsSensitive(false);
      setPriority("MEDIUM");
      showToast(`Submitted ${created.ticket_code}`);
    } catch {
      setCreateError("Network error while submitting complaint.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOrReopen(action: "VERIFY_CLOSE" | "REOPEN") {
    if (!detail) return;
    setDetailError("");
    setConflictMsg("");
    setActionSaving(action);
    try {
      const res = await fetch(`/api/complaints/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "VERIFY_CLOSE"
            ? {
                version: detail.version,
                action: "VERIFY_CLOSE",
                remarks: verifyNote.trim() || undefined,
              }
            : {
                version: detail.version,
                action: "REOPEN",
                reason: reopenReason.trim(),
              }
        ),
      });
      const payload = await res.json();
      if (res.status === 409) {
        setConflictMsg(
          payload.error ||
            "This ticket was updated elsewhere. Reload to see the latest version."
        );
        return;
      }
      if (!res.ok) {
        setDetailError(payload.error || "Action failed.");
        return;
      }
      const updated = payload.complaint as ComplaintDetailView;
      setDetail(updated);
      setMyComplaints((curr) =>
        curr.map((c) => (c.id === updated.id ? updated : c))
      );
      setCampusComplaints((curr) =>
        curr.map((c) => (c.id === updated.id ? updated : c))
      );
      setReopenReason("");
      setVerifyNote("");
      showToast(
        action === "VERIFY_CLOSE"
          ? `${updated.ticket_code} verified & closed`
          : `${updated.ticket_code} reopened for follow-up`
      );
    } catch {
      setDetailError("Network error while updating ticket.");
    } finally {
      setActionSaving("");
    }
  }

  async function handlePostComment(event: React.FormEvent) {
    event.preventDefault();
    if (!detail || !commentText.trim()) return;
    setPostingComment(true);
    setDetailError("");
    try {
      const res = await fetch(`/api/complaints/${detail.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: commentText.trim() }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setDetailError(payload.error || "Failed to post comment.");
        return;
      }
      setDetail({
        ...detail,
        activity: [...detail.activity, payload.activity],
      });
      setCommentText("");
    } catch {
      setDetailError("Network error while posting comment.");
    } finally {
      setPostingComment(false);
    }
  }

  const atSpamLimit = activeCount >= MAX_ACTIVE_COMPLAINTS_PER_STUDENT;

  return (
    <div className="space-y-5">
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[70] rounded-xl bg-[#142B50] px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* KPI Row + Primary Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid flex-1 grid-cols-3 gap-2.5 sm:max-w-lg sm:gap-3">
          <div className="rounded-xl border border-[#DCE4F0] bg-white p-3">
            <p className="text-[11px] font-medium text-[#5B6B82]">Active Limit</p>
            <p
              className={`mt-1 text-xl font-bold ${
                atSpamLimit ? "text-rose-700" : "text-[#142B50]"
              }`}
            >
              {activeCount}/{MAX_ACTIVE_COMPLAINTS_PER_STUDENT}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE4F0] bg-white p-3">
            <p className="text-[11px] font-medium text-[#5B6B82]">To Verify</p>
            <p className="mt-1 text-xl font-bold text-purple-700">
              {awaitingCount}
            </p>
          </div>
          <div className="rounded-xl border border-[#DCE4F0] bg-white p-3">
            <p className="text-[11px] font-medium text-[#5B6B82]">Closed</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {closedCount}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError("");
            setCreateOpen(true);
          }}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#142B50] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4E89] sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          New Complaint
        </button>
      </div>

      {atSpamLimit && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            You have reached the maximum of{" "}
            <span className="font-semibold">
              {MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints
            </span>
            . Verify completed fixes or join an existing campus issue using
            &ldquo;I have this issue too&rdquo;.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto border-b border-[#DCE4F0] pb-2.5">
        {(
          [
            { key: "MINE", label: `My Complaints (${myComplaints.length})`, icon: ClipboardList },
            { key: "CAMPUS", label: `Open Floor Issues (${openCampusIssues.length})`, icon: Users },
            { key: "ANNOUNCEMENTS", label: `Announcements (${announcements.length})`, icon: Megaphone },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold sm:text-sm ${
                tab === item.key
                  ? "bg-[#142B50] text-white"
                  : "bg-white text-[#5B6B82] ring-1 ring-[#DCE4F0] hover:bg-[#E8EEF8]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-center text-sm text-[#5B6B82]">
          Loading your hostel workspace...
        </div>
      ) : error ? (
        <EmptyState
          icon={AlertTriangle}
          title="Unable to load complaints"
          description={error}
          action={
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white"
            >
              Retry
            </button>
          }
        />
      ) : (
        <>
          {(tab === "MINE" || tab === "CAMPUS") && (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-[#DCE4F0] bg-white p-3.5 sm:flex-row">
              <label className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8CA3]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ticket, title, category..."
                  className="h-10 w-full rounded-lg border border-[#C7D5E8] pl-9 pr-3 text-sm text-[#142B50] outline-none focus:border-[#1D4E89]"
                />
              </label>
              {tab === "MINE" && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-10 rounded-lg border border-[#C7D5E8] bg-white px-3 text-sm text-[#142B50]"
                  aria-label="Filter by status"
                >
                  <option value="">All statuses</option>
                  <option value="SUBMITTED">Submitted</option>
                  <option value="ACKNOWLEDGED">Acknowledged</option>
                  <option value="ASSIGNED">Assigned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="AWAITING_VERIFICATION">Awaiting Verification</option>
                  <option value="REOPENED">Reopened</option>
                  <option value="CLOSED">Closed</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              )}
            </div>
          )}

          {/* Tab 1: My Complaints */}
          {tab === "MINE" &&
            (filteredMine.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No complaints yet"
                description="Report a room or corridor issue to start tracking it through to verified closure."
                action={
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white"
                  >
                    Submit first complaint
                  </button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filteredMine.map((c) => (
                  <article
                    key={c.id}
                    className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-xs transition-colors hover:border-[#B5C6DF]"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#E8EEF8] px-2 py-0.5 font-mono text-xs font-semibold text-[#142B50]">
                            {c.ticket_code}
                          </span>
                          <StatusBadge status={c.status} />
                          <PriorityBadge priority={c.priority} />
                          {c.is_sensitive && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                              Private / Sensitive
                            </span>
                          )}
                          {c.affected_count > 1 && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              {c.affected_count} affected
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-base font-semibold text-[#142B50]">
                          {c.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#5B6B82]">
                          {c.category} • Block {c.block}, Floor {c.floor}, Room{" "}
                          {c.room_number} • Updated {formatShortDate(c.updated_at)}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 sm:shrink-0">
                        {!c.is_sensitive && (
                          <button
                            type="button"
                            onClick={() => void handleCopyShareLink(c.ticket_code)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C6D4EC] bg-white px-3 py-1.5 text-xs font-semibold text-[#142B50] hover:bg-[#E8EEF8]"
                          >
                            {copiedCode === c.ticket_code ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Share
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => void loadDetail(c.id)}
                          className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold text-white ${
                            c.status === "AWAITING_VERIFICATION"
                              ? "bg-purple-700 hover:bg-purple-800"
                              : "bg-[#142B50] hover:bg-[#1D4E89]"
                          }`}
                        >
                          {c.status === "AWAITING_VERIFICATION"
                            ? "Verify / Reopen"
                            : "View Details"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ))}

          {/* Tab 2: Open Floor / Campus Issues (duplicate support) */}
          {tab === "CAMPUS" &&
            (openCampusIssues.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No open campus issues"
                description="Non-sensitive active complaints across hostel floors will appear here so residents can avoid duplicates."
              />
            ) : (
              <div className="space-y-3">
                {openCampusIssues.map((c) => {
                  const isMine = c.reporter_id === user.id;
                  return (
                    <article
                      key={c.id}
                      className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-xs"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#E8EEF8] px-2 py-0.5 font-mono text-xs font-semibold text-[#142B50]">
                              {c.ticket_code}
                            </span>
                            <StatusBadge status={c.status} />
                            <PriorityBadge priority={c.priority} />
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                              {c.affected_count} affected
                            </span>
                          </div>
                          <h3 className="mt-2 text-sm font-semibold text-[#142B50] sm:text-base">
                            {c.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#5B6B82]">
                            {c.category} • Block {c.block}, Floor {c.floor} •{" "}
                            Reported by {c.reporter_name}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 sm:shrink-0">
                          {isMine ? (
                            <span className="rounded-lg bg-[#E8EEF8] px-3 py-1.5 text-xs font-semibold text-[#142B50]">
                              Your ticket
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={
                                Boolean(c.has_supported) || supportingId === c.id
                              }
                              onClick={() => void handleSupport(c.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                c.has_supported
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : "bg-[#1D4E89] text-white hover:bg-[#142B50]"
                              } disabled:cursor-not-allowed`}
                            >
                              <ThumbsUp className="h-3.5 w-3.5" />
                              {c.has_supported
                                ? "Supported (+1)"
                                : supportingId === c.id
                                  ? "Adding..."
                                  : "I have this issue too"}
                            </button>
                          )}
                          <a
                            href={`/track/${c.ticket_code}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-[#C6D4EC] px-2.5 py-1.5 text-xs font-semibold text-[#142B50] hover:bg-[#E8EEF8]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Track
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}

          {/* Tab 3: Announcements */}
          {tab === "ANNOUNCEMENTS" &&
            (announcements.length === 0 ? (
              <EmptyState
                icon={Megaphone}
                title="No announcements"
                description="Notices published by the hostel office will appear here."
              />
            ) : (
              <div className="space-y-3">
                {announcements.map((a) => (
                  <article
                    key={a.id}
                    className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-[#142B50]">{a.title}</h3>
                      {a.is_pinned && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          Pinned
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#5B6B82]">
                      {a.category} • Posted by {a.created_by_name} •{" "}
                      {formatShortDate(a.created_at)}
                    </p>
                    <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-[#24364F]">
                      {a.body}
                    </p>
                  </article>
                ))}
              </div>
            ))}
        </>
      )}

      {/* Create Complaint Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1E36]/50 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close complaint modal"
            className="absolute inset-0"
            onClick={() => setCreateOpen(false)}
          />
          <form
            onSubmit={handleCreateSubmit}
            className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E8EEF8] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#142B50]">
                  Submit Maintenance Complaint
                </h2>
                <p className="text-xs text-[#5B6B82]">
                  Active tickets: {activeCount}/{MAX_ACTIVE_COMPLAINTS_PER_STUDENT}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-2 text-[#5B6B82] hover:bg-[#E8EEF8]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#24364F]">
                  Category
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as ComplaintCategory)
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] bg-white px-2.5 text-sm font-normal"
                  >
                    {COMPLAINT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[#24364F]">
                  Block
                  <select
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] bg-white px-2.5 text-sm font-normal"
                  >
                    {HOSTEL_BLOCKS.map((b) => (
                      <option key={b} value={b}>
                        Block {b}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-semibold text-[#24364F]">
                  Floor
                  <input
                    type="number"
                    min={0}
                    max={20}
                    required
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 text-sm font-normal"
                  />
                </label>
              </div>

              {/* Live Duplicate Warning */}
              {(checkingDuplicates || duplicates.length > 0) && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                    {checkingDuplicates ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    {checkingDuplicates
                      ? "Checking for duplicate complaints on this floor..."
                      : `${duplicates.length} open ${category} issue${
                          duplicates.length === 1 ? "" : "s"
                        } already found on Block ${block} Floor ${floor}`}
                  </div>
                  {duplicates.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {duplicates.slice(0, 3).map((dup) => (
                        <div
                          key={dup.id}
                          className="flex flex-col gap-2 rounded-lg bg-white p-2.5 ring-1 ring-amber-200 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#142B50]">
                              {dup.ticket_code} • {dup.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#5B6B82]">
                              {dup.affected_count} affected •{" "}
                              {dup.status.replaceAll("_", " ")}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={
                              dup.reporter_id === user.id ||
                              Boolean(dup.has_supported) ||
                              supportingId === dup.id
                            }
                            onClick={() => void handleSupport(dup.id)}
                            className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg bg-[#1D4E89] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#142B50] disabled:bg-emerald-600 disabled:opacity-90"
                          >
                            <ThumbsUp className="h-3 w-3" />
                            {dup.reporter_id === user.id
                              ? "Your ticket"
                              : dup.has_supported
                                ? "Supported (+1)"
                                : "I have this issue too"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#24364F]">
                  Room / Location
                  <input
                    required
                    maxLength={30}
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="e.g., A-304"
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 text-sm font-normal"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#24364F]">
                  Suggested Priority
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as ComplaintPriority)
                    }
                    className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] bg-white px-2.5 text-sm font-normal"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#24364F]">
                Issue Title
                <input
                  required
                  minLength={3}
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary (e.g., Low water pressure in corridor)"
                  className="mt-1.5 h-10 w-full rounded-lg border border-[#C7D5E8] px-3 text-sm font-normal"
                />
              </label>

              <label className="block text-xs font-semibold text-[#24364F]">
                Description
                <textarea
                  required
                  minLength={5}
                  maxLength={2000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue clearly so the maintenance team can locate and fix it."
                  className="mt-1.5 min-h-24 w-full rounded-lg border border-[#C7D5E8] px-3 py-2 text-sm font-normal"
                />
              </label>

              {/* Photo Upload */}
              <div>
                <span className="block text-xs font-semibold text-[#24364F]">
                  Photo Evidence (optional, JPEG/PNG/WebP, max 3 MB)
                </span>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#C6D4EC] bg-[#E8EEF8]/60 px-3 py-2 text-xs font-semibold text-[#142B50] hover:bg-[#E8EEF8]">
                    {uploadingPhoto ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                    {uploadingPhoto ? "Uploading..." : photoUrl ? "Replace Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto}
                      className="sr-only"
                    />
                  </label>
                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl(null)}
                      className="text-xs font-medium text-rose-700 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={photoUrl}
                    alt="Uploaded issue preview"
                    className="mt-2.5 max-h-40 rounded-xl border border-[#DCE4F0] object-contain"
                  />
                )}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3 text-xs text-[#24364F]">
                <input
                  type="checkbox"
                  checked={isSensitive}
                  onChange={(e) => setIsSensitive(e.target.checked)}
                  className="mt-0.5 h-4 w-4"
                />
                <span>
                  <span className="font-semibold">Mark as sensitive/private</span>{" "}
                  — hides this ticket from public feeds, duplicate checks, and{" "}
                  <code>/track/</code> share links. For active safety or medical
                  emergencies, contact official campus security immediately.
                </span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E8EEF8] pt-4">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-[#DCE4F0] px-4 py-2 text-sm font-semibold text-[#5B6B82]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingPhoto || atSpamLimit}
                className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1D4E89] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit Complaint"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Detail & Verify/Reopen Modal */}
      {selectedId && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1E36]/50 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close detail modal"
            className="absolute inset-0"
            onClick={() => setSelectedId(null)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-[#E8EEF8] pb-3">
              <div className="min-w-0">
                <p className="font-mono text-xs font-semibold text-[#1D4E89]">
                  {detail?.ticket_code ?? "Loading..."}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-[#142B50]">
                  {detail?.title ?? "Complaint Details"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-2 text-[#5B6B82] hover:bg-[#E8EEF8]"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-10 text-center text-sm text-[#5B6B82]">
                Loading ticket details...
              </div>
            ) : !detail ? (
              <div className="py-6 text-sm text-rose-700">
                {detailError || "Ticket could not be loaded."}
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {conflictMsg && (
                  <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
                    <span>{conflictMsg}</span>
                    <button
                      type="button"
                      onClick={() => void loadDetail(detail.id)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 font-semibold text-white"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Reload
                    </button>
                  </div>
                )}

                {detailError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                    {detailError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={detail.status} />
                  <PriorityBadge priority={detail.priority} />
                  <span className="text-xs text-[#5B6B82]">
                    {detail.category} • Block {detail.block}, Floor {detail.floor},{" "}
                    Room {detail.room_number}
                  </span>
                </div>

                <div className="rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-3.5">
                  <LifecycleStepper status={detail.status} />
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
                    Description
                  </p>
                  <p className="mt-1 text-sm leading-6 text-[#24364F]">
                    {detail.description}
                  </p>
                  {detail.photo_url && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={detail.photo_url}
                      alt={`Photo for ${detail.ticket_code}`}
                      className="mt-3 max-h-64 w-full rounded-xl border border-[#DCE4F0] object-contain"
                    />
                  )}
                </div>

                {detail.resolution_remarks && (
                  <div className="rounded-xl border border-purple-200 bg-purple-50 p-3.5 text-sm text-purple-950">
                    <p className="text-xs font-semibold uppercase tracking-wide text-purple-800">
                      Maintainer Resolution Remarks
                    </p>
                    <p className="mt-1">{detail.resolution_remarks}</p>
                  </div>
                )}

                {detail.rejection_reason && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
                    <p className="text-xs font-semibold uppercase tracking-wide text-rose-800">
                      Rejection Reason
                    </p>
                    <p className="mt-1">{detail.rejection_reason}</p>
                  </div>
                )}

                {detail.force_close_reason && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                      Closed via Warden Override
                    </p>
                    <p className="mt-1">{detail.force_close_reason}</p>
                  </div>
                )}

                {/* Student Verify / Reopen Panel */}
                {detail.status === "AWAITING_VERIFICATION" &&
                  detail.reporter_id === user.id && (
                    <div className="space-y-3 rounded-2xl border border-purple-200 bg-purple-50/70 p-4">
                      <h3 className="text-sm font-bold text-[#142B50]">
                        Verify Resolution
                      </h3>
                      <p className="text-xs text-[#5B6B82]">
                        Only you can confirm this repair is complete. Close the
                        ticket if fixed, or reopen with a reason if the issue
                        persists.
                      </p>

                      <input
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Optional confirmation note (e.g., Flow looks good now)"
                        className="h-9 w-full rounded-lg border border-[#C7D5E8] bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={Boolean(actionSaving)}
                        onClick={() => void handleVerifyOrReopen("VERIFY_CLOSE")}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {actionSaving === "VERIFY_CLOSE"
                          ? "Closing..."
                          : "Confirm Fixed & Close Ticket"}
                      </button>

                      <div className="border-t border-purple-200 pt-3">
                        <textarea
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="Reason to reopen (at least 5 characters)..."
                          className="min-h-16 w-full rounded-lg border border-orange-300 bg-white px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={
                            reopenReason.trim().length < 5 || Boolean(actionSaving)
                          }
                          onClick={() => void handleVerifyOrReopen("REOPEN")}
                          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-orange-400 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
                        >
                          <RotateCcw className="h-4 w-4" />
                          {actionSaving === "REOPEN"
                            ? "Reopening..."
                            : "Not Fixed — Reopen Ticket"}
                        </button>
                      </div>
                    </div>
                  )}

                {/* Activity Log */}
                <div>
                  <h3 className="text-sm font-semibold text-[#142B50]">
                    Activity Timeline
                  </h3>
                  <ol className="mt-3 space-y-3 border-l-2 border-[#DCE4F0] pl-4">
                    {detail.activity.map((item) => (
                      <li key={item.id} className="relative">
                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1D4E89]" />
                        <p className="text-sm text-[#24364F]">{item.message}</p>
                        <p className="text-[11px] text-[#5B6B82]">
                          {item.actor_name} • {formatDate(item.created_at)}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Comment box */}
                {detail.reporter_id === user.id && (
                  <form
                    onSubmit={handlePostComment}
                    className="flex flex-col gap-2 border-t border-[#E8EEF8] pt-4 sm:flex-row"
                  >
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a comment or follow-up note..."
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
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
