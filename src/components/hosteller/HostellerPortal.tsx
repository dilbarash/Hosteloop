"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Building2,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Droplets,
  ExternalLink,
  Hammer,
  HelpCircle,
  Home,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  User,
  Users,
  Wifi,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { LifecycleStepper } from "@/components/shared/LifecycleStepper";
import { PriorityBadge } from "@/components/shared/PriorityBadge";
import { StatusBadge } from "@/components/shared/StatusBadge";
import {
  ACTIVE_COMPLAINT_STATUSES,
  ALLOWED_UPLOAD_MIME_TYPES,
  COMPLAINT_CATEGORIES,
  EMERGENCY_DISCLAIMER,
  HOSTEL_BLOCKS,
  MAX_ACTIVE_COMPLAINTS_PER_STUDENT,
  MAX_UPLOAD_SIZE_BYTES,
  PRIORITIES,
  ROLE_LABELS,
} from "@/lib/constants";
import type {
  AnnouncementView,
  ComplaintCategory,
  ComplaintDetailView,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintView,
  PublicUser,
} from "@/types/hostelloop";

export type HostellerTab =
  | "DASHBOARD"
  | "MINE"
  | "CAMPUS"
  | "ANNOUNCEMENTS"
  | "PROFILE";

type MyStatusPill =
  | "ALL"
  | "IN_PROGRESS"
  | "AWAITING_VERIFICATION"
  | "CLOSED"
  | "REOPENED";

type AnnouncementCategoryPill = "ALL" | "MAINTENANCE" | "MESS" | "GENERAL";

const DESCRIPTION_MAX_CHARS = 500;
const NOTIFICATION_PREFS_KEY = "hostelloop_demo_hosteller_notif_prefs";

interface NotificationPrefs {
  statusUpdates: boolean;
  announcementAlerts: boolean;
  verificationReminders: boolean;
}

const DEFAULT_NOTIF_PREFS: NotificationPrefs = {
  statusUpdates: true,
  announcementAlerts: true,
  verificationReminders: true,
};

const CATEGORY_ICON_MAP: Record<
  ComplaintCategory,
  React.ComponentType<{ className?: string }>
> = {
  Plumbing: Droplets,
  Electrical: Zap,
  Carpentry: Hammer,
  Cleaning: Sparkles,
  Internet: Wifi,
  Other: HelpCircle,
};

const STATUS_PILLS: Array<{ key: MyStatusPill; label: string }> = [
  { key: "ALL", label: "All" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "AWAITING_VERIFICATION", label: "Awaiting Verification" },
  { key: "CLOSED", label: "Closed" },
  { key: "REOPENED", label: "Reopened" },
];

const ANNOUNCEMENT_PILLS: Array<{
  key: AnnouncementCategoryPill;
  label: string;
}> = [
  { key: "ALL", label: "All" },
  { key: "MAINTENANCE", label: "Maintenance" },
  { key: "MESS", label: "Mess" },
  { key: "GENERAL", label: "General" },
];

function classifyAnnouncementCategory(
  rawCategory: string
): Exclude<AnnouncementCategoryPill, "ALL"> {
  const cat = rawCategory.trim().toLowerCase();
  if (
    cat.includes("mess") ||
    cat.includes("food") ||
    cat.includes("dining") ||
    cat.includes("canteen")
  ) {
    return "MESS";
  }
  if (
    cat.includes("maint") ||
    cat.includes("plumb") ||
    cat.includes("water") ||
    cat.includes("electr") ||
    cat.includes("carpent") ||
    cat.includes("clean") ||
    cat.includes("internet") ||
    cat.includes("wifi") ||
    cat.includes("repair") ||
    cat.includes("operat")
  ) {
    return "MAINTENANCE";
  }
  return "GENERAL";
}

function formatDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

function formatShortDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

interface CombinedTimelineEntry {
  id: string;
  kind: "ACTIVITY" | "UPDATE";
  title: string;
  message: string;
  actorLabel: string;
  status?: ComplaintStatus | null;
  photoUrl?: string | null;
  createdAt: string;
}

function buildCombinedTimeline(detail: ComplaintDetailView): CombinedTimelineEntry[] {
  const entries: CombinedTimelineEntry[] = [];
  const activityMessages = new Set<string>();

  for (const a of detail.activity) {
    activityMessages.add(`${a.message.trim()}|${a.to_status ?? ""}`);
    entries.push({
      id: `act-${a.id}`,
      kind: "ACTIVITY",
      title: a.action.replaceAll("_", " "),
      message: a.message,
      actorLabel: a.actor_name,
      status: a.to_status,
      createdAt: a.created_at,
    });
  }

  for (const u of detail.task_updates) {
    const dedupeKey = `${u.remarks.trim()}|${u.status_after}`;
    if (activityMessages.has(dedupeKey) && !u.photo_url) {
      continue;
    }
    entries.push({
      id: `upd-${u.id}`,
      kind: "UPDATE",
      title: "Maintenance Update",
      message: u.remarks,
      actorLabel: u.author_name,
      status: u.status_after,
      photoUrl: u.photo_url,
      createdAt: u.created_at,
    });
  }

  return entries.sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

async function copyTextWithFallback(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

interface HostellerPortalProps {
  user: PublicUser;
  initialTab?: HostellerTab;
  initialOpenCreate?: boolean;
  initialTicketId?: string;
}

export function HostellerPortal({
  user,
  initialTab = "DASHBOARD",
  initialOpenCreate = false,
  initialTicketId,
}: HostellerPortalProps) {
  const router = useRouter();
  const [tab, setTab] = useState<HostellerTab>(initialTab);
  const [myComplaints, setMyComplaints] = useState<ComplaintView[]>([]);
  const [campusComplaints, setCampusComplaints] = useState<ComplaintView[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusPill, setStatusPill] = useState<MyStatusPill>("ALL");
  const [announcementPill, setAnnouncementPill] =
    useState<AnnouncementCategoryPill>("ALL");
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [supportingId, setSupportingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Local demo notification preferences (hydrated safely after mount)
  const [notifPrefs, setNotifPrefs] =
    useState<NotificationPrefs>(DEFAULT_NOTIF_PREFS);

  // Create complaint modal state
  const [createOpen, setCreateOpen] = useState(initialOpenCreate);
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
  const [manualCopyUrl, setManualCopyUrl] = useState<string | null>(null);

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

  // Load local demo notification prefs after mount (no hydration mismatch)
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(NOTIFICATION_PREFS_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as Partial<NotificationPrefs>;
          setNotifPrefs({
            statusUpdates: Boolean(parsed.statusUpdates ?? true),
            announcementAlerts: Boolean(parsed.announcementAlerts ?? true),
            verificationReminders: Boolean(parsed.verificationReminders ?? true),
          });
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function toggleNotifPref(key: keyof NotificationPrefs) {
    setNotifPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem(
          NOTIFICATION_PREFS_KEY,
          JSON.stringify(next)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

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
        if (!mineRes.ok) {
          throw new Error(mineData.error || "Failed to load your complaints.");
        }
        if (!campusRes.ok) {
          throw new Error(campusData.error || "Failed to load campus issues.");
        }
        if (!annRes.ok) {
          throw new Error(annData.error || "Failed to load announcements.");
        }
        if (cancelled) return;
        setMyComplaints(mineData.complaints ?? []);
        setCampusComplaints(campusData.complaints ?? []);
        setAnnouncements(annData.announcements ?? []);
        setNowMs(Date.now());
        setError("");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load portal data."
          );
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
    setManualCopyUrl(null);
    try {
      const res = await fetch(`/api/complaints/${id}`);
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload.error || "Failed to load complaint details.");
      }
      setDetail(payload.complaint as ComplaintDetailView);
    } catch (err) {
      setDetailError(
        err instanceof Error ? err.message : "Failed to load complaint details."
      );
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Auto-open a complaint if linked via /hosteller/complaints/[id]
  useEffect(() => {
    if (!initialTicketId) return;
    let cancelled = false;
    async function openInitial() {
      await Promise.resolve();
      if (!cancelled) {
        void loadDetail(initialTicketId as string);
      }
    }
    void openInitial();
    return () => {
      cancelled = true;
    };
  }, [initialTicketId, loadDetail]);

  const activeCount = useMemo(
    () =>
      myComplaints.filter((c) => ACTIVE_COMPLAINT_STATUSES.includes(c.status))
        .length,
    [myComplaints]
  );

  const statusCounts = useMemo(
    () => ({
      inProgress: myComplaints.filter((c) => c.status === "IN_PROGRESS").length,
      awaiting: myComplaints.filter((c) => c.status === "AWAITING_VERIFICATION")
        .length,
      closed: myComplaints.filter((c) => c.status === "CLOSED").length,
      reopened: myComplaints.filter((c) => c.status === "REOPENED").length,
    }),
    [myComplaints]
  );

  const publishedAnnouncements = useMemo(() => {
    return announcements.filter((a) => {
      if (!a.expires_at || nowMs === null) return true;
      return new Date(a.expires_at).getTime() > nowMs;
    });
  }, [announcements, nowMs]);

  const filteredAnnouncements = useMemo(() => {
    if (announcementPill === "ALL") return publishedAnnouncements;
    return publishedAnnouncements.filter(
      (a) => classifyAnnouncementCategory(a.category) === announcementPill
    );
  }, [publishedAnnouncements, announcementPill]);

  const filteredMine = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myComplaints.filter((c) => {
      if (statusPill !== "ALL" && c.status !== statusPill) return false;
      if (!q) return true;
      return (
        c.ticket_code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.room_number.toLowerCase().includes(q)
      );
    });
  }, [myComplaints, search, statusPill]);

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

  const recentActivity = useMemo(() => {
    return [...myComplaints]
      .sort(
        (a, b) =>
          new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      )
      .slice(0, 5);
  }, [myComplaints]);

  const combinedTimeline = useMemo(
    () => (detail ? buildCombinedTimeline(detail) : []),
    [detail]
  );

  const completionPhotos = useMemo(() => {
    if (!detail) return [];
    return detail.task_updates.filter((u) => Boolean(u.photo_url));
  }, [detail]);

  async function handleCopyShareLink(ticketCode: string, showInlineFallback = false) {
    const url = `${window.location.origin}/track/${ticketCode}`;
    const copied = await copyTextWithFallback(url);
    if (copied) {
      setCopiedCode(ticketCode);
      setManualCopyUrl(null);
      showToast(`Status link copied for ${ticketCode}`);
      window.setTimeout(() => {
        setCopiedCode((curr) => (curr === ticketCode ? null : curr));
      }, 2500);
    } else {
      if (showInlineFallback) {
        setManualCopyUrl(url);
      }
      showToast(`Copy link manually: /track/${ticketCode}`);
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

    // Client-side validation matching /api/upload
    if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
      setCreateError(
        "Unsupported file type. Please upload a JPEG, PNG, or WebP image."
      );
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setCreateError("The selected file is empty.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setCreateError("Image is too large. Maximum allowed size is 3 MB.");
      event.target.value = "";
      return;
    }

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

    if (activeCount >= MAX_ACTIVE_COMPLAINTS_PER_STUDENT) {
      setCreateError(
        `You already have ${MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints open. Verify a completed fix or support an existing floor issue before submitting another.`
      );
      return;
    }

    if (description.trim().length > DESCRIPTION_MAX_CHARS) {
      setCreateError(
        `Description must be ${DESCRIPTION_MAX_CHARS} characters or fewer.`
      );
      return;
    }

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
      if (res.status === 429) {
        setCreateError(
          payload.error ||
            `Limit reached: you can have at most ${MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints at once.`
        );
        return;
      }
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
      setTab("MINE");
      setStatusPill("ALL");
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
            "This ticket was updated by someone else. Please reload to view the latest status."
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
      showToast("Comment added");
    } catch {
      setDetailError("Network error while posting comment.");
    } finally {
      setPostingComment(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const atSpamLimit = activeCount >= MAX_ACTIVE_COMPLAINTS_PER_STUDENT;

  const navTabs: Array<{
    key: HostellerTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: "DASHBOARD", label: "Dashboard", icon: Home },
    { key: "MINE", label: `My Complaints (${myComplaints.length})`, icon: ClipboardList },
    { key: "CAMPUS", label: `Floor Issues (${openCampusIssues.length})`, icon: Users },
    {
      key: "ANNOUNCEMENTS",
      label: `Announcements (${publishedAnnouncements.length})`,
      icon: Megaphone,
    },
    { key: "PROFILE", label: "Profile", icon: User },
  ];

  function openFilteredComplaints(pill: MyStatusPill) {
    setStatusPill(pill);
    setTab("MINE");
  }

  return (
    <div className="space-y-5 overflow-x-hidden">
      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-[70] max-w-[calc(100vw-2rem)] rounded-xl bg-[#142B50] px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {/* Navigation Tabs */}
      <nav
        className="flex gap-2 overflow-x-auto border-b border-[#DCE4F0] pb-2.5"
        aria-label="Hosteller sections"
      >
        {navTabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                tab === item.key
                  ? "bg-[#142B50] text-white"
                  : "bg-white text-[#5B6B82] ring-1 ring-[#DCE4F0] hover:bg-[#E8EEF8]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="rounded-2xl border border-[#DCE4F0] bg-white p-8 text-center text-sm text-[#5B6B82]">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#1D4E89]" />
          Loading your hostel workspace...
        </div>
      ) : error ? (
        <EmptyState
          icon={AlertTriangle}
          title="Unable to load Hosteller Portal"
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
          {/* ===================== DASHBOARD ===================== */}
          {tab === "DASHBOARD" && (
            <div className="space-y-5">
              {/* Greeting & CTA Banner */}
              <section className="overflow-hidden rounded-2xl bg-[#142B50] p-5 text-white shadow-sm sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-blue-200">
                      Hosteller Dashboard
                    </p>
                    <h2 className="mt-1 text-xl font-bold tracking-tight sm:text-2xl">
                      Welcome back, {user.full_name}
                    </h2>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-blue-100 sm:text-sm">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5" />
                        Block {user.block ?? "—"}
                        {user.floor !== null && user.floor !== undefined
                          ? ` • Floor ${user.floor}`
                          : ""}
                        {user.room_number ? ` • Room ${user.room_number}` : ""}
                      </span>
                      <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold">
                        {activeCount}/{MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active
                        tickets
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCreateError("");
                      setCreateOpen(true);
                    }}
                    className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-[#142B50] shadow-xs transition-colors hover:bg-[#E8EEF8] sm:w-auto"
                  >
                    <Plus className="h-4 w-4" />
                    Report an Issue
                  </button>
                </div>
              </section>

              {atSpamLimit && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950 sm:text-sm">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  <p>
                    You have reached the limit of{" "}
                    <span className="font-semibold">
                      {MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints
                    </span>
                    . Please verify completed repairs or join an open issue on
                    your floor via &ldquo;I have this issue too&rdquo;.
                  </p>
                </div>
              )}

              {/* Status Summary Cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {(
                  [
                    {
                      label: "In Progress",
                      value: statusCounts.inProgress,
                      pill: "IN_PROGRESS" as MyStatusPill,
                      accent: "text-amber-700",
                      icon: Wrench,
                    },
                    {
                      label: "Awaiting Verification",
                      value: statusCounts.awaiting,
                      pill: "AWAITING_VERIFICATION" as MyStatusPill,
                      accent: "text-purple-700",
                      icon: CheckCircle2,
                    },
                    {
                      label: "Closed",
                      value: statusCounts.closed,
                      pill: "CLOSED" as MyStatusPill,
                      accent: "text-emerald-700",
                      icon: Check,
                    },
                    {
                      label: "Reopened",
                      value: statusCounts.reopened,
                      pill: "REOPENED" as MyStatusPill,
                      accent: "text-orange-700",
                      icon: RotateCcw,
                    },
                  ] as const
                ).map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={() => openFilteredComplaints(card.pill)}
                      className="rounded-xl border border-[#DCE4F0] bg-white p-4 text-left transition-colors hover:border-[#1D4E89] hover:bg-[#F8FAFD]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#5B6B82]">
                          {card.label}
                        </p>
                        <Icon className={`h-4 w-4 shrink-0 ${card.accent}`} />
                      </div>
                      <p className={`mt-2 text-2xl font-bold ${card.accent}`}>
                        {card.value}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Recent Activity + Latest Announcements Preview */}
              <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
                <section className="min-w-0 rounded-2xl border border-[#DCE4F0] bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E8EEF8] px-4 py-3.5">
                    <h3 className="text-sm font-semibold text-[#142B50]">
                      Recent Activity
                    </h3>
                    <button
                      type="button"
                      onClick={() => openFilteredComplaints("ALL")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4E89] hover:underline"
                    >
                      View all
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {recentActivity.length === 0 ? (
                    <div className="p-4">
                      <EmptyState
                        icon={ClipboardList}
                        title="No activity yet"
                        description="Your submitted complaints and status updates will appear here."
                        action={
                          <button
                            type="button"
                            onClick={() => setCreateOpen(true)}
                            className="rounded-lg bg-[#142B50] px-4 py-2 text-xs font-semibold text-white"
                          >
                            Report an Issue
                          </button>
                        }
                      />
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E8EEF8]">
                      {recentActivity.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => void loadDetail(c.id)}
                            className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F8FAFD]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-[#142B50]">
                                {c.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[#5B6B82]">
                                {c.ticket_code} • {c.category} •{" "}
                                {formatShortDate(c.updated_at)}
                              </p>
                            </div>
                            <StatusBadge status={c.status} className="shrink-0" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="min-w-0 rounded-2xl border border-[#DCE4F0] bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E8EEF8] px-4 py-3.5">
                    <h3 className="text-sm font-semibold text-[#142B50]">
                      Latest Announcements
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab("ANNOUNCEMENTS")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4E89] hover:underline"
                    >
                      All notices
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {publishedAnnouncements.length === 0 ? (
                    <div className="p-4 text-sm text-[#5B6B82]">
                      No published announcements right now.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#E8EEF8]">
                      {publishedAnnouncements.slice(0, 3).map((a) => (
                        <div key={a.id} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-semibold text-[#142B50]">
                              {a.title}
                            </p>
                            {a.is_pinned && (
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                                Pinned
                              </span>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5B6B82]">
                            {a.body}
                          </p>
                          <p className="mt-1 text-[11px] text-[#7C8CA3]">
                            {a.category} • {formatShortDate(a.created_at)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* ===================== MY COMPLAINTS ===================== */}
          {tab === "MINE" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-3.5">
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <label className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8CA3]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search ticket code, title, or category..."
                      className="h-10 w-full rounded-lg border border-[#C7D5E8] pl-9 pr-3 text-sm text-[#142B50] outline-none focus:border-[#1D4E89]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError("");
                      setCreateOpen(true);
                    }}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#142B50] px-4 text-xs font-semibold text-white hover:bg-[#1D4E89] sm:text-sm"
                  >
                    <Plus className="h-4 w-4" />
                    Report an Issue
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto pb-1">
                  {STATUS_PILLS.map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setStatusPill(pill.key)}
                      className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                        statusPill === pill.key
                          ? "bg-[#142B50] text-white"
                          : "border border-[#DCE4F0] bg-white text-[#5B6B82] hover:bg-[#E8EEF8]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMine.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title="No matching complaints"
                  description={
                    myComplaints.length === 0
                      ? "Report a room or corridor issue to start tracking it through to verified closure."
                      : "Try clearing your search or switching to the All status filter."
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => setCreateOpen(true)}
                      className="rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white"
                    >
                      Report an Issue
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
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                              <Users className="h-3 w-3" />
                              {c.affected_count} affected
                            </span>
                            {c.is_sensitive && (
                              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                                Private / Sensitive
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-base font-semibold text-[#142B50]">
                            {c.title}
                          </h3>
                          <p className="mt-1 text-xs text-[#5B6B82]">
                            {c.category} • Block {c.block}, Floor {c.floor}, Room{" "}
                            {c.room_number} • {formatShortDate(c.created_at)}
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
                              {copiedCode === c.ticket_code ? "Copied" : "Copy Link"}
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
              )}
            </div>
          )}

          {/* ===================== OPEN FLOOR ISSUES ===================== */}
          {tab === "CAMPUS" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#DCE4F0] bg-white p-3.5">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7C8CA3]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search open floor issues by ticket, title, category, or block..."
                    className="h-10 w-full rounded-lg border border-[#C7D5E8] pl-9 pr-3 text-sm text-[#142B50] outline-none focus:border-[#1D4E89]"
                  />
                </label>
              </div>

              {openCampusIssues.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title="No open floor issues"
                  description="Non-sensitive active complaints across hostel floors appear here so you can join an existing report instead of duplicating it."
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
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                <Users className="h-3 w-3" />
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
                                  Boolean(c.has_supported) ||
                                  supportingId === c.id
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
              )}
            </div>
          )}

          {/* ===================== ANNOUNCEMENTS ===================== */}
          {tab === "ANNOUNCEMENTS" && (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1">
                {ANNOUNCEMENT_PILLS.map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setAnnouncementPill(pill.key)}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      announcementPill === pill.key
                        ? "bg-[#142B50] text-white"
                        : "border border-[#DCE4F0] bg-white text-[#5B6B82] hover:bg-[#E8EEF8]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {filteredAnnouncements.length === 0 ? (
                <EmptyState
                  icon={Megaphone}
                  title="No announcements in this category"
                  description="Published notices from the hostel office matching this filter will appear here."
                />
              ) : (
                <div className="space-y-3">
                  {filteredAnnouncements.map((a) => (
                    <article
                      key={a.id}
                      className="rounded-2xl border border-[#DCE4F0] bg-white p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-[#142B50]">
                          {a.title}
                        </h3>
                        {a.is_pinned && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            Pinned
                          </span>
                        )}
                        <span className="rounded-full bg-[#E8EEF8] px-2 py-0.5 text-[11px] font-medium text-[#1D4E89]">
                          {a.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#5B6B82]">
                        Posted by {a.created_by_name} •{" "}
                        {formatShortDate(a.created_at)}
                      </p>
                      <p className="mt-2.5 whitespace-pre-wrap text-sm leading-6 text-[#24364F]">
                        {a.body}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ===================== PROFILE & SUPPORT ===================== */}
          {tab === "PROFILE" && (
            <div className="grid gap-5 lg:grid-cols-2">
              {/* Student Profile Details */}
              <section className="rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#E8EEF8] text-[#142B50]">
                    <User className="h-6 w-6" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-bold text-[#142B50]">
                      {user.full_name}
                    </h2>
                    <span className="inline-flex rounded-full bg-[#E8EEF8] px-2 py-0.5 text-[11px] font-semibold text-[#142B50]">
                      {ROLE_LABELS[user.role]}
                    </span>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-[#E8EEF8] pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-medium text-[#5B6B82]">
                      Demo Email
                    </dt>
                    <dd className="mt-0.5 break-all font-mono text-xs text-[#142B50]">
                      {user.email}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#5B6B82]">
                      Hostel Block
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#142B50]">
                      {user.block ? `Block ${user.block}` : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#5B6B82]">Floor</dt>
                    <dd className="mt-0.5 font-semibold text-[#142B50]">
                      {user.floor !== null && user.floor !== undefined
                        ? `Floor ${user.floor}`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-[#5B6B82]">
                      Room Number
                    </dt>
                    <dd className="mt-0.5 font-semibold text-[#142B50]">
                      {user.room_number ?? "—"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 border-t border-[#E8EEF8] pt-4">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={loggingOut}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-semibold text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" />
                    {loggingOut ? "Signing out..." : "Sign out of HostelLoop"}
                  </button>
                </div>
              </section>

              {/* Demo Notification Preferences + Support */}
              <div className="space-y-5">
                <section className="rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#1D4E89]" />
                      <h3 className="text-sm font-bold text-[#142B50]">
                        Notification Preferences
                      </h3>
                    </div>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                      Demo / Local UI only
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#5B6B82]">
                    These toggles are stored only in your browser for demo
                    preview and do not send emails, SMS, or push notifications.
                  </p>

                  <div className="mt-4 space-y-3">
                    {(
                      [
                        {
                          key: "statusUpdates" as const,
                          label: "Ticket status updates",
                          hint: "Preview alert setting when a ticket is assigned or updated.",
                        },
                        {
                          key: "verificationReminders" as const,
                          label: "Verification reminders",
                          hint: "Preview alert setting when repairs await your sign-off.",
                        },
                        {
                          key: "announcementAlerts" as const,
                          label: "Hostel announcements",
                          hint: "Preview alert setting for new maintenance or mess notices.",
                        },
                      ] as const
                    ).map((pref) => (
                      <label
                        key={pref.key}
                        className="flex items-start justify-between gap-3 rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#142B50]">
                            {pref.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[#5B6B82]">
                            {pref.hint}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifPrefs[pref.key]}
                          onChange={() => toggleNotifPref(pref.key)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#142B50]"
                        />
                      </label>
                    ))}
                  </div>
                </section>

                <section className="rounded-2xl border border-[#DCE4F0] bg-white p-5 shadow-xs">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    <h3 className="text-sm font-bold text-[#142B50]">
                      Campus Support &amp; Safety Notice
                    </h3>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-[#5B6B82]">
                    {EMERGENCY_DISCLAIMER}
                  </p>
                  <div className="mt-3 rounded-xl border border-[#E8EEF8] bg-[#F8FAFC] p-3 text-xs text-[#24364F]">
                    <p className="font-semibold text-[#142B50]">
                      Hostel Maintenance Desk (Demo Info)
                    </p>
                    <p className="mt-1">Office: Admin Block, Room W-101</p>
                    <p>Hours: Mon–Sat, 9:00 AM – 6:00 PM</p>
                    <p className="mt-1 text-[11px] text-[#5B6B82]">
                      Use your institution&rsquo;s official campus security,
                      medical, or fire helpline for any active emergency.
                    </p>
                  </div>
                </section>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================== REPORT AN ISSUE MODAL ===================== */}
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
                  Report an Issue
                </h2>
                <p className="text-xs text-[#5B6B82]">
                  Active complaint limit: {activeCount}/
                  {MAX_ACTIVE_COMPLAINTS_PER_STUDENT}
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

            {atSpamLimit && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  You already have {MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active
                  complaints open. Please verify a completed fix or support an
                  existing floor issue below instead of opening a new ticket.
                </span>
              </div>
            )}

            {createError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 sm:text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              {/* Category Icon Selector */}
              <div>
                <span className="block text-xs font-semibold text-[#24364F]">
                  Category
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {COMPLAINT_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICON_MAP[cat];
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-semibold transition-colors ${
                          selected
                            ? "border-[#142B50] bg-[#142B50] text-white"
                            : "border-[#DCE4F0] bg-white text-[#5B6B82] hover:bg-[#E8EEF8]"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span className="truncate">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                                : "I have this issue too (+1 affected)"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_160px]">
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
                <span className="flex items-center justify-between gap-2">
                  <span>Description</span>
                  <span
                    className={`font-mono text-[11px] ${
                      description.length >= DESCRIPTION_MAX_CHARS
                        ? "text-rose-700"
                        : "text-[#5B6B82]"
                    }`}
                  >
                    {description.length}/{DESCRIPTION_MAX_CHARS}
                  </span>
                </span>
                <textarea
                  required
                  minLength={5}
                  maxLength={DESCRIPTION_MAX_CHARS}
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
                    {uploadingPhoto
                      ? "Uploading..."
                      : photoUrl
                        ? "Replace Photo"
                        : "Upload Photo"}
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

              {/* Privacy & Safety / Non-Emergency Notice */}
              <div className="space-y-2.5 rounded-xl border border-[#DCE4F0] bg-[#F8FAFC] p-3 text-xs text-[#24364F]">
                <label className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={isSensitive}
                    onChange={(e) => setIsSensitive(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0"
                  />
                  <span>
                    <span className="font-semibold">
                      Mark as sensitive / private
                    </span>{" "}
                    — hides this ticket from Open Floor Issues, duplicate checks,
                    and public <code>/track/</code> share links.
                  </span>
                </label>
                <div className="flex items-start gap-2 border-t border-[#DCE4F0] pt-2 text-[11px] text-[#5B6B82]">
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <p>
                    <strong className="text-[#142B50]">
                      Safety &amp; Security notice:
                    </strong>{" "}
                    {EMERGENCY_DISCLAIMER}
                  </p>
                </div>
              </div>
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

      {/* ===================== COMPLAINT DETAILS MODAL ===================== */}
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
                    <span className="font-medium">{conflictMsg}</span>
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

                {/* Meta badges + Copy Status Link */}
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={detail.status} />
                    <PriorityBadge priority={detail.priority} />
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                      <Users className="h-3 w-3" />
                      {detail.affected_count} affected
                    </span>
                  </div>

                  {!detail.is_sensitive ? (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyShareLink(detail.ticket_code, true)
                      }
                      className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#C6D4EC] bg-[#E8EEF8] px-3 py-1.5 text-xs font-semibold text-[#142B50] hover:bg-[#dce6f5] sm:w-auto"
                    >
                      {copiedCode === detail.ticket_code ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedCode === detail.ticket_code
                        ? "Status Link Copied!"
                        : "Copy Status Link"}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700">
                      <Lock className="h-3.5 w-3.5" />
                      Private (not shareable)
                    </span>
                  )}
                </div>

                {manualCopyUrl && (
                  <div className="rounded-xl border border-[#C6D4EC] bg-[#F8FAFC] p-2.5 text-xs">
                    <p className="mb-1 text-[#5B6B82]">
                      Clipboard unavailable — copy this status link manually:
                    </p>
                    <input
                      readOnly
                      value={manualCopyUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded-lg border border-[#C7D5E8] bg-white px-2.5 py-1.5 font-mono text-[11px] text-[#142B50]"
                    />
                  </div>
                )}

                <p className="text-xs text-[#5B6B82]">
                  {detail.category} • Block {detail.block}, Floor {detail.floor},{" "}
                  Room {detail.room_number} • Filed{" "}
                  {formatDate(detail.created_at)}
                </p>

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
                    <div className="mt-3">
                      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#5B6B82]">
                        Submitted Complaint Photo
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={detail.photo_url}
                        alt={`Photo for ${detail.ticket_code}`}
                        className="max-h-64 w-full rounded-xl border border-[#DCE4F0] object-contain"
                      />
                    </div>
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

                {completionPhotos.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#5B6B82]">
                      Completion &amp; Repair Photos
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {completionPhotos.map((u) => (
                        <figure
                          key={u.id}
                          className="overflow-hidden rounded-xl border border-[#DCE4F0] bg-[#F8FAFC]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={u.photo_url as string}
                            alt={`Repair update for ${detail.ticket_code}`}
                            className="h-44 w-full object-contain"
                          />
                          <figcaption className="border-t border-[#E8EEF8] px-3 py-2 text-[11px] text-[#5B6B82]">
                            {u.author_name} • {formatShortDate(u.created_at)}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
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
                        Only you can confirm this repair is complete. Verify &amp;
                        close if fixed, or reopen the issue with a mandatory
                        reason if it persists.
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
                          : "Verify & Close"}
                      </button>

                      <div className="border-t border-purple-200 pt-3">
                        <textarea
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="Reason to reopen (mandatory, at least 5 characters)..."
                          className="min-h-16 w-full rounded-lg border border-orange-300 bg-white px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={
                            reopenReason.trim().length < 5 ||
                            Boolean(actionSaving)
                          }
                          onClick={() => void handleVerifyOrReopen("REOPEN")}
                          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-orange-400 bg-orange-50 px-4 py-2 text-sm font-semibold text-orange-900 hover:bg-orange-100 disabled:opacity-50"
                        >
                          <RotateCcw className="h-4 w-4" />
                          {actionSaving === "REOPEN"
                            ? "Reopening..."
                            : "Reopen Issue"}
                        </button>
                      </div>
                    </div>
                  )}

                {/* Combined Timeline (complaint_activity + task_updates) */}
                <div>
                  <h3 className="text-sm font-semibold text-[#142B50]">
                    Combined Timeline
                  </h3>
                  {combinedTimeline.length === 0 ? (
                    <p className="mt-2 text-xs text-[#5B6B82]">
                      No timeline events yet.
                    </p>
                  ) : (
                    <ol className="mt-3 space-y-3 border-l-2 border-[#DCE4F0] pl-4">
                      {combinedTimeline.map((item) => (
                        <li key={item.id} className="relative">
                          <span
                            className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white ${
                              item.kind === "UPDATE"
                                ? "bg-purple-600"
                                : "bg-[#1D4E89]"
                            }`}
                          />
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#5B6B82]">
                              {item.title}
                            </span>
                            {item.status && (
                              <StatusBadge
                                status={item.status}
                                className="!px-2 !py-0 !text-[10px]"
                              />
                            )}
                          </div>
                          <p className="mt-0.5 text-sm text-[#24364F]">
                            {item.message}
                          </p>
                          <p className="text-[11px] text-[#5B6B82]">
                            {item.actorLabel} • {formatDate(item.createdAt)}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {/* Follow-up Comment box */}
                {detail.reporter_id === user.id && (
                  <form
                    onSubmit={handlePostComment}
                    className="flex flex-col gap-2 border-t border-[#E8EEF8] pt-4 sm:flex-row"
                  >
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add a follow-up comment..."
                      className="h-10 flex-1 rounded-lg border border-[#C7D5E8] px-3 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentText.trim()}
                      aria-label="Post follow-up comment"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#142B50] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span>{postingComment ? "Posting..." : "Send"}</span>
                      {!postingComment && <Send className="h-3.5 w-3.5" />}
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
