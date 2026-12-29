"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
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
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  ThumbsUp,
  User,
  Users,
  Wifi,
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
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "AWAITING_VERIFICATION", label: "Awaiting verify" },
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

function formatLocationCode(block: string, floor: number, room?: string) {
  return room ? `${block} · F${floor} · ${room}` : `${block} · F${floor}`;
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
      title: "Maintenance update",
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

const inputCls =
  "mt-1 h-9 w-full rounded-md border border-[#E2E0DA] bg-white px-3 text-sm font-normal text-[#161618] placeholder:text-[#85848A] outline-none transition-colors focus:border-[#1C4946] focus:ring-2 focus:ring-[#1C4946]/15";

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

  const [notifPrefs, setNotifPrefs] =
    useState<NotificationPrefs>(DEFAULT_NOTIF_PREFS);

  // Create modal state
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
    }, 3200);
  }, []);

  const [reloadKey, setReloadKey] = useState(0);

  const loadAll = useCallback(() => {
    setReloadKey((k) => k + 1);
  }, []);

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
      showToast(`Link copied for ${ticketCode}`);
      window.setTimeout(() => {
        setCopiedCode((curr) => (curr === ticketCode ? null : curr));
      }, 2200);
    } else {
      if (showInlineFallback) {
        setManualCopyUrl(url);
      }
      showToast(`Copy manually: /track/${ticketCode}`);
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
          ? "Already supported."
          : "Added +1 affected."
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

    if (!(ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(file.type)) {
      setCreateError("Only JPEG, PNG, or WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setCreateError("Selected file is empty.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      setCreateError("Image must be 3 MB or smaller.");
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
      setCreateError("Network error during upload.");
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
        `Active ticket limit reached (${MAX_ACTIVE_COMPLAINTS_PER_STUDENT}/${MAX_ACTIVE_COMPLAINTS_PER_STUDENT}). Verify a completed fix or support an open floor issue.`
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
            `Limit reached: max ${MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active complaints.`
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
      showToast(`Filed ${created.ticket_code}`);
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
            "Updated elsewhere. Reload to view the latest version."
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
          ? `${updated.ticket_code} closed`
          : `${updated.ticket_code} reopened`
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
      showToast("Comment posted");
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
    { key: "DASHBOARD", label: "Overview", icon: Home },
    { key: "MINE", label: `My tickets (${myComplaints.length})`, icon: ClipboardList },
    { key: "CAMPUS", label: `Floor issues (${openCampusIssues.length})`, icon: Users },
    {
      key: "ANNOUNCEMENTS",
      label: `Notices (${publishedAnnouncements.length})`,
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
          className="fixed bottom-4 right-4 z-[70] max-w-[calc(100vw-2rem)] rounded-md border border-[#253634] bg-[#161618] px-3.5 py-2 text-xs font-medium text-white"
        >
          {toast}
        </div>
      )}

      {/* Horizontal Underline Tabs */}
      <nav
        className="flex gap-1 overflow-x-auto border-b border-[#E2E0DA]"
        aria-label="Hosteller sections"
      >
        {navTabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`-mb-px inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? "border-[#1C4946] text-[#161618]"
                  : "border-transparent text-[#5C5C62] hover:text-[#161618]"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {loading ? (
        <div className="rounded-lg border border-[#E2E0DA] bg-white p-8 text-center text-xs text-[#5C5C62]">
          <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin text-[#1C4946]" />
          Loading tickets…
        </div>
      ) : error ? (
        <EmptyState
          title="Unable to load Hosteller Portal"
          description={error}
          action={
            <button
              type="button"
              onClick={() => void loadAll()}
              className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153835]"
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
              {/* Calm Report Issue Primary Bar */}
              <section className="flex flex-col gap-3 rounded-lg border border-[#E2E0DA] bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-[#161618]">
                    {user.full_name}
                  </h2>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-[#5C5C62]">
                    <span>
                      {formatLocationCode(
                        user.block ?? "—",
                        user.floor ?? 0,
                        user.room_number ?? undefined
                      )}
                    </span>
                    <span className="text-[#CFCCC3]">·</span>
                    <span>
                      {activeCount}/{MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCreateError("");
                    setCreateOpen(true);
                  }}
                  className="inline-flex h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#1C4946] px-4 text-xs font-medium text-white transition-colors hover:bg-[#153835] sm:w-auto"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Report issue
                </button>
              </section>

              {atSpamLimit && (
                <div className="rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] px-3.5 py-2.5 text-xs text-[#5C4415]">
                  Active limit reached ({MAX_ACTIVE_COMPLAINTS_PER_STUDENT}/
                  {MAX_ACTIVE_COMPLAINTS_PER_STUDENT}). Verify completed tickets or add +1 affected to an open floor issue.
                </div>
              )}

              {/* Plain Typographic Status Summary Strip */}
              <div className="grid grid-cols-2 divide-x divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white lg:grid-cols-4 lg:divide-y-0">
                {(
                  [
                    { label: "In progress", value: statusCounts.inProgress, pill: "IN_PROGRESS" as MyStatusPill },
                    { label: "Awaiting verify", value: statusCounts.awaiting, pill: "AWAITING_VERIFICATION" as MyStatusPill },
                    { label: "Closed", value: statusCounts.closed, pill: "CLOSED" as MyStatusPill },
                    { label: "Reopened", value: statusCounts.reopened, pill: "REOPENED" as MyStatusPill },
                  ] as const
                ).map((card) => (
                  <button
                    key={card.label}
                    type="button"
                    onClick={() => openFilteredComplaints(card.pill)}
                    className="px-4 py-3.5 text-left transition-colors hover:bg-[#F0EFEA]/60 sm:px-5"
                  >
                    <p className="text-[11px] font-medium text-[#5C5C62]">
                      {card.label}
                    </p>
                    <p className="mt-1 font-mono text-2xl font-semibold tracking-tight text-[#161618] tabular-nums">
                      {card.value}
                    </p>
                  </button>
                ))}
              </div>

              {/* Recent Activity + Notices Preview */}
              <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
                <section className="min-w-0 rounded-lg border border-[#E2E0DA] bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E0DA] px-4 py-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">
                      Recent tickets
                    </h3>
                    <button
                      type="button"
                      onClick={() => openFilteredComplaints("ALL")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1C4946] hover:underline"
                    >
                      View all
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  {recentActivity.length === 0 ? (
                    <div className="p-4">
                      <EmptyState
                        title="No tickets filed"
                        description="Report a room or corridor issue to track it here."
                        action={
                          <button
                            type="button"
                            onClick={() => setCreateOpen(true)}
                            className="rounded-md bg-[#1C4946] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#153835]"
                          >
                            Report issue
                          </button>
                        }
                      />
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E2E0DA]">
                      {recentActivity.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => void loadDetail(c.id)}
                            className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F0EFEA]/50"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[#161618]">
                                {c.title}
                              </p>
                              <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                                {c.ticket_code} · {c.category} · {formatShortDate(c.updated_at)}
                              </p>
                            </div>
                            <StatusBadge status={c.status} className="shrink-0" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="min-w-0 rounded-lg border border-[#E2E0DA] bg-white">
                  <div className="flex items-center justify-between gap-2 border-b border-[#E2E0DA] px-4 py-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5C5C62]">
                      Latest notices
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab("ANNOUNCEMENTS")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1C4946] hover:underline"
                    >
                      All
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>

                  {publishedAnnouncements.length === 0 ? (
                    <p className="px-4 py-5 text-xs text-[#5C5C62]">
                      No published notices right now.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E0DA]">
                      {publishedAnnouncements.slice(0, 3).map((a) => (
                        <div key={a.id} className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-xs font-semibold text-[#161618]">
                              {a.title}
                            </p>
                            {a.is_pinned && (
                              <span className="rounded border border-[#E2D8C3] bg-[#F6F2E9] px-1.5 py-0 font-mono text-[10px] font-medium text-[#72531F]">
                                Pinned
                              </span>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#5C5C62]">
                            {a.body}
                          </p>
                          <p className="mt-1 font-mono text-[10px] text-[#85848A]">
                            {a.category} · {formatShortDate(a.created_at)}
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
              <div className="flex flex-col gap-3 rounded-lg border border-[#E2E0DA] bg-white p-3.5">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <label className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85848A]" />
                    <input
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search code, title, category…"
                      className="h-9 w-full rounded-md border border-[#E2E0DA] bg-[#F6F5F1]/60 pl-8 pr-3 text-sm text-[#161618] placeholder:text-[#85848A] outline-none focus:border-[#1C4946] focus:bg-white"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateError("");
                      setCreateOpen(true);
                    }}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#1C4946] px-3.5 text-xs font-medium text-white hover:bg-[#153835]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Report issue
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {STATUS_PILLS.map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setStatusPill(pill.key)}
                      className={`shrink-0 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        statusPill === pill.key
                          ? "border-[#1C4946] bg-[#1C4946] text-white"
                          : "border-[#E2E0DA] bg-white text-[#5C5C62] hover:bg-[#F0EFEA]"
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredMine.length === 0 ? (
                <EmptyState
                  title="No matching tickets"
                  description={
                    myComplaints.length === 0
                      ? "Report an issue to start tracking it through to closure."
                      : "Clear your search or switch the status filter."
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => setCreateOpen(true)}
                      className="rounded-md bg-[#1C4946] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#153835]"
                    >
                      Report issue
                    </button>
                  }
                />
              ) : (
                <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
                  {filteredMine.map((c) => (
                    <article
                      key={c.id}
                      className="px-4 py-3.5 transition-colors hover:bg-[#F6F5F1]/60 sm:px-5"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-medium text-[#161618]">
                              {c.ticket_code}
                            </span>
                            <StatusBadge status={c.status} />
                            <PriorityBadge priority={c.priority} />
                            <span className="font-mono text-[11px] text-[#5C5C62]">
                              {c.affected_count} affected
                            </span>
                            {c.is_sensitive && (
                              <span className="inline-flex items-center gap-1 rounded border border-[#E3CCCC] bg-[#F7EDED] px-1.5 py-0.5 text-[10px] font-medium text-[#722C2C]">
                                <Lock className="h-2.5 w-2.5" />
                                Private
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-sm font-semibold tracking-tight text-[#161618]">
                            {c.title}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                            {c.category} · {formatLocationCode(c.block, c.floor, c.room_number)} · {formatShortDate(c.created_at)}
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2 sm:shrink-0">
                          {!c.is_sensitive && (
                            <button
                              type="button"
                              onClick={() => void handleCopyShareLink(c.ticket_code)}
                              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#E2E0DA] bg-white px-2.5 text-xs font-medium text-[#161618] hover:bg-[#F0EFEA]"
                            >
                              {copiedCode === c.ticket_code ? (
                                <Check className="h-3 w-3 text-[#2F6A4F]" />
                              ) : (
                                <Copy className="h-3 w-3 text-[#85848A]" />
                              )}
                              {copiedCode === c.ticket_code ? "Copied" : "Copy link"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void loadDetail(c.id)}
                            className={`h-8 rounded-md px-3 text-xs font-medium text-white transition-colors ${
                              c.status === "AWAITING_VERIFICATION"
                                ? "bg-[#1C4946] hover:bg-[#153835]"
                                : "bg-[#161618] hover:bg-[#2B2B2F]"
                            }`}
                          >
                            {c.status === "AWAITING_VERIFICATION"
                              ? "Verify & close"
                              : "Details"}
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
              <div className="rounded-lg border border-[#E2E0DA] bg-white p-3.5">
                <label className="relative block">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#85848A]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search floor issues by code, title, category, block…"
                    className="h-9 w-full rounded-md border border-[#E2E0DA] bg-[#F6F5F1]/60 pl-8 pr-3 text-sm text-[#161618] placeholder:text-[#85848A] outline-none focus:border-[#1C4946] focus:bg-white"
                  />
                </label>
              </div>

              {openCampusIssues.length === 0 ? (
                <EmptyState
                  title="No open floor issues"
                  description="Active non-sensitive issues across floors appear here so residents can add +1 affected."
                />
              ) : (
                <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
                  {openCampusIssues.map((c) => {
                    const isMine = c.reporter_id === user.id;
                    return (
                      <article
                        key={c.id}
                        className="px-4 py-3.5 transition-colors hover:bg-[#F6F5F1]/60 sm:px-5"
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-medium text-[#161618]">
                                {c.ticket_code}
                              </span>
                              <StatusBadge status={c.status} />
                              <PriorityBadge priority={c.priority} />
                              <span className="font-mono text-[11px] font-medium text-[#5C5C62]">
                                {c.affected_count} affected
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-sm font-semibold tracking-tight text-[#161618]">
                              {c.title}
                            </h3>
                            <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                              {c.category} · {c.block} · F{c.floor} · {c.reporter_name}
                            </p>
                          </div>

                          <div className="flex flex-wrap gap-2 sm:shrink-0">
                            {isMine ? (
                              <span className="inline-flex h-8 items-center rounded-md border border-[#E2E0DA] bg-[#F0EFEA] px-2.5 text-xs font-medium text-[#5C5C62]">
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
                                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                                  c.has_supported
                                    ? "border-[#C9DDD2] bg-[#EDF4F0] text-[#25553F]"
                                    : "border-[#1C4946] bg-[#1C4946] text-white hover:bg-[#153835]"
                                } disabled:cursor-not-allowed`}
                              >
                                <ThumbsUp className="h-3 w-3" />
                                {c.has_supported
                                  ? "Supported (+1)"
                                  : supportingId === c.id
                                    ? "Adding…"
                                    : "I have this too"}
                              </button>
                            )}
                            <a
                              href={`/track/${c.ticket_code}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#E2E0DA] bg-white px-2.5 text-xs font-medium text-[#161618] hover:bg-[#F0EFEA]"
                            >
                              <ExternalLink className="h-3 w-3 text-[#85848A]" />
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
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {ANNOUNCEMENT_PILLS.map((pill) => (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setAnnouncementPill(pill.key)}
                    className={`shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      announcementPill === pill.key
                        ? "border-[#1C4946] bg-[#1C4946] text-white"
                        : "border-[#E2E0DA] bg-white text-[#5C5C62] hover:bg-[#F0EFEA]"
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {filteredAnnouncements.length === 0 ? (
                <EmptyState
                  title="No notices in this category"
                  description="Published notices matching this filter appear here."
                />
              ) : (
                <div className="divide-y divide-[#E2E0DA] overflow-hidden rounded-lg border border-[#E2E0DA] bg-white">
                  {filteredAnnouncements.map((a) => (
                    <article key={a.id} className="px-4 py-4 sm:px-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold tracking-tight text-[#161618]">
                          {a.title}
                        </h3>
                        {a.is_pinned && (
                          <span className="rounded border border-[#E2D8C3] bg-[#F6F2E9] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#72531F]">
                            Pinned
                          </span>
                        )}
                        <span className="rounded border border-[#E2E0DA] bg-[#F0EFEA] px-1.5 py-0.5 text-[10px] font-medium text-[#5C5C62]">
                          {a.category}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-[#85848A]">
                        {a.created_by_name} · {formatShortDate(a.created_at)}
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#3F3F44]">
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
              <section className="rounded-lg border border-[#E2E0DA] bg-white p-5">
                <div className="flex items-center justify-between gap-2 border-b border-[#E2E0DA] pb-4">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold tracking-tight text-[#161618]">
                      {user.full_name}
                    </h2>
                    <p className="mt-0.5 font-mono text-xs text-[#85848A]">
                      {user.email}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#C5D6D4] bg-[#EBF1F0] px-2 py-0.5 text-[11px] font-medium text-[#1C4946]">
                    {ROLE_LABELS[user.role]}
                  </span>
                </div>

                <dl className="mt-4 grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
                      Block
                    </dt>
                    <dd className="mt-1 font-mono font-semibold text-[#161618]">
                      {user.block ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
                      Floor
                    </dt>
                    <dd className="mt-1 font-mono font-semibold text-[#161618]">
                      {user.floor !== null && user.floor !== undefined
                        ? `F${user.floor}`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-medium uppercase tracking-wider text-[#85848A]">
                      Room
                    </dt>
                    <dd className="mt-1 font-mono font-semibold text-[#161618]">
                      {user.room_number ?? "—"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 border-t border-[#E2E0DA] pt-4">
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={loggingOut}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[#E3CCCC] bg-[#F7EDED] px-4 text-xs font-medium text-[#722C2C] transition-colors hover:bg-[#efe0e0] disabled:opacity-60"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {loggingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              </section>

              <div className="space-y-5">
                <section className="rounded-lg border border-[#E2E0DA] bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold tracking-tight text-[#161618]">
                      Notification preferences
                    </h3>
                    <span className="rounded border border-[#E2E0DA] bg-[#F0EFEA] px-1.5 py-0.5 font-mono text-[10px] text-[#5C5C62]">
                      Demo / local
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#85848A]">
                    Stored in this browser only. No outbound email, SMS, or push alerts are sent.
                  </p>

                  <div className="mt-3 divide-y divide-[#E2E0DA]">
                    {(
                      [
                        {
                          key: "statusUpdates" as const,
                          label: "Ticket status updates",
                          hint: "When a ticket is assigned or updated.",
                        },
                        {
                          key: "verificationReminders" as const,
                          label: "Verification reminders",
                          hint: "When a repair awaits your sign-off.",
                        },
                        {
                          key: "announcementAlerts" as const,
                          label: "Hostel notices",
                          hint: "When new maintenance or mess notices post.",
                        },
                      ] as const
                    ).map((pref) => (
                      <label
                        key={pref.key}
                        className="flex cursor-pointer items-start justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="text-xs font-medium text-[#161618]">
                            {pref.label}
                          </p>
                          <p className="text-[11px] text-[#85848A]">
                            {pref.hint}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifPrefs[pref.key]}
                          onChange={() => toggleNotifPref(pref.key)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#1C4946]"
                        />
                      </label>
                    ))}
                  </div>
                </section>

                <section className="rounded-lg border border-[#E2E0DA] bg-white p-5 text-xs">
                  <h3 className="text-sm font-semibold tracking-tight text-[#161618]">
                    Maintenance desk &amp; scope
                  </h3>
                  <p className="mt-1.5 leading-5 text-[#5C5C62]">
                    {EMERGENCY_DISCLAIMER}
                  </p>
                  <div className="mt-3 border-t border-[#E2E0DA] pt-3 font-mono text-[11px] text-[#5C5C62]">
                    <p>Office: Admin Block · W-101 (demo)</p>
                    <p className="mt-0.5">Hours: Mon–Sat · 09:00–18:00</p>
                  </div>
                </section>
              </div>
            </div>
          )}
        </>
      )}

      {/* ===================== REPORT ISSUE MODAL ===================== */}
      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#161618]/45 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close complaint modal"
            className="absolute inset-0"
            onClick={() => setCreateOpen(false)}
          />
          <form
            onSubmit={handleCreateSubmit}
            className="relative z-10 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-lg border border-[#E2E0DA] bg-white p-5 sm:rounded-lg"
          >
            <div className="flex items-start justify-between border-b border-[#E2E0DA] pb-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[#161618]">
                  Report issue
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-[#85848A]">
                  Quota: {activeCount}/{MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-md p-1.5 text-[#5C5C62] hover:bg-[#F0EFEA]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {atSpamLimit && (
              <div className="mt-4 rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] px-3 py-2 text-xs text-[#5C4415]">
                Limit reached ({MAX_ACTIVE_COMPLAINTS_PER_STUDENT}/
                {MAX_ACTIVE_COMPLAINTS_PER_STUDENT} active). Close a completed ticket or join an open floor issue below.
              </div>
            )}

            {createError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3 py-2 text-xs text-[#722C2C]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{createError}</span>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#161618]">
                  Category
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {COMPLAINT_CATEGORIES.map((cat) => {
                    const Icon = CATEGORY_ICON_MAP[cat];
                    const selected = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`flex flex-col items-center justify-center gap-1 rounded-md border px-2 py-2 text-[11px] font-medium transition-colors ${
                          selected
                            ? "border-[#1C4946] bg-[#1C4946] text-white"
                            : "border-[#E2E0DA] bg-white text-[#5C5C62] hover:bg-[#F0EFEA]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="truncate">{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block text-xs font-medium text-[#161618]">
                  Block
                  <select
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    className={inputCls}
                  >
                    {HOSTEL_BLOCKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Floor
                  <input
                    type="number"
                    min={0}
                    max={20}
                    required
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    className={`${inputCls} font-mono`}
                  />
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Room
                  <input
                    required
                    maxLength={30}
                    value={roomNumber}
                    onChange={(e) => setRoomNumber(e.target.value)}
                    placeholder="A-304"
                    className={`${inputCls} font-mono`}
                  />
                </label>
              </div>

              {/* Clean inline duplicate-alert bar (left amber stripe) */}
              {(checkingDuplicates || duplicates.length > 0) && (
                <div className="rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#FBF9F4] px-3.5 py-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#5C4415]">
                    {checkingDuplicates ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : null}
                    {checkingDuplicates
                      ? "Checking open floor tickets…"
                      : `${duplicates.length} open ${category.toLowerCase()} ${
                          duplicates.length === 1 ? "ticket" : "tickets"
                        } on ${block} · F${floor}`}
                  </div>
                  {duplicates.length > 0 && (
                    <div className="mt-2 divide-y divide-[#E9E1CF]">
                      {duplicates.slice(0, 3).map((dup) => (
                        <div
                          key={dup.id}
                          className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#161618]">
                              <span className="font-mono text-[#5C5C62]">
                                {dup.ticket_code}
                              </span>{" "}
                              · {dup.title}
                            </p>
                            <p className="font-mono text-[10px] text-[#85848A]">
                              {dup.affected_count} affected ·{" "}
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
                            className={`inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
                              dup.has_supported
                                ? "border-[#C9DDD2] bg-[#EDF4F0] text-[#25553F]"
                                : "border-[#1C4946] bg-[#1C4946] text-white hover:bg-[#153835]"
                            } disabled:opacity-70`}
                          >
                            <ThumbsUp className="h-3 w-3" />
                            {dup.reporter_id === user.id
                              ? "Yours"
                              : dup.has_supported
                                ? "Supported (+1)"
                                : "I have this too (+1)"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
                <label className="block text-xs font-medium text-[#161618]">
                  Title
                  <input
                    required
                    minLength={3}
                    maxLength={140}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Short issue summary"
                    className={inputCls}
                  />
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Priority
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as ComplaintPriority)
                    }
                    className={inputCls}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium text-[#161618]">
                <span className="flex items-center justify-between gap-2">
                  <span>Description</span>
                  <span
                    className={`font-mono text-[11px] ${
                      description.length >= DESCRIPTION_MAX_CHARS
                        ? "text-[#8F3A3A]"
                        : "text-[#85848A]"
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
                  placeholder="Exact location and what needs fixing."
                  className="mt-1 min-h-20 w-full rounded-md border border-[#E2E0DA] bg-white px-3 py-2 text-sm font-normal text-[#161618] placeholder:text-[#85848A] outline-none focus:border-[#1C4946] focus:ring-2 focus:ring-[#1C4946]/15"
                />
              </label>

              <div>
                <span className="block text-xs font-medium text-[#161618]">
                  Photo <span className="font-normal text-[#85848A]">(JPEG, PNG, WebP · max 3 MB)</span>
                </span>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[#E2E0DA] bg-[#F6F5F1] px-3 text-xs font-medium text-[#161618] hover:bg-[#F0EFEA]">
                    {uploadingPhoto ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <ImagePlus className="h-3.5 w-3.5 text-[#5C5C62]" />
                    )}
                    {uploadingPhoto ? "Uploading…" : photoUrl ? "Replace" : "Attach photo"}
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
                      className="text-xs font-medium text-[#8F3A3A] hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                {photoUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={photoUrl}
                    alt="Issue photo preview"
                    className="mt-2 max-h-36 rounded-md border border-[#E2E0DA] object-contain"
                  />
                )}
              </div>

              <div className="space-y-2 rounded-md border border-[#E2E0DA] bg-[#F6F5F1] p-3 text-[11px] leading-4 text-[#5C5C62]">
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={isSensitive}
                    onChange={(e) => setIsSensitive(e.target.checked)}
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[#1C4946]"
                  />
                  <span>
                    <strong className="text-[#161618]">Private / sensitive ticket</strong> — excluded from floor feed, duplicate checks, and public <code>/track/</code> links.
                  </span>
                </label>
                <p className="border-t border-[#E2E0DA] pt-2 text-[#85848A]">
                  {EMERGENCY_DISCLAIMER}
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2 border-t border-[#E2E0DA] pt-4">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-9 rounded-md border border-[#E2E0DA] bg-white px-3.5 text-xs font-medium text-[#5C5C62] hover:bg-[#F0EFEA]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || uploadingPhoto || atSpamLimit}
                className="h-9 rounded-md bg-[#1C4946] px-4 text-xs font-medium text-white hover:bg-[#153835] disabled:opacity-50"
              >
                {submitting ? "Submitting…" : "Submit ticket"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================== COMPLAINT DETAILS MODAL ===================== */}
      {selectedId && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#161618]/45 p-0 sm:items-center sm:p-4">
          <button
            type="button"
            aria-label="Close detail modal"
            className="absolute inset-0"
            onClick={() => setSelectedId(null)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-lg border border-[#E2E0DA] bg-white p-5 sm:rounded-lg">
            <div className="flex items-start justify-between gap-3 border-b border-[#E2E0DA] pb-3">
              <div className="min-w-0">
                <p className="font-mono text-xs font-medium text-[#85848A]">
                  {detail?.ticket_code ?? "Loading…"}
                </p>
                <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#161618]">
                  {detail?.title ?? "Ticket details"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md p-1.5 text-[#5C5C62] hover:bg-[#F0EFEA]"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-10 text-center text-xs text-[#5C5C62]">
                Loading ticket…
              </div>
            ) : !detail ? (
              <div className="py-6 text-xs text-[#722C2C]">
                {detailError || "Ticket could not be loaded."}
              </div>
            ) : (
              <div className="mt-4 space-y-5">
                {conflictMsg && (
                  <div className="flex flex-col gap-2 rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] p-3 text-xs text-[#5C4415] sm:flex-row sm:items-center sm:justify-between">
                    <span>{conflictMsg}</span>
                    <button
                      type="button"
                      onClick={() => void loadDetail(detail.id)}
                      className="inline-flex h-7 shrink-0 items-center justify-center gap-1 rounded-md bg-[#735017] px-2.5 text-xs font-medium text-white"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Reload
                    </button>
                  </div>
                )}

                {detailError && (
                  <div className="rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3 py-2 text-xs text-[#722C2C]">
                    {detailError}
                  </div>
                )}

                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={detail.status} />
                    <PriorityBadge priority={detail.priority} />
                    <span className="font-mono text-[11px] text-[#5C5C62]">
                      {detail.affected_count} affected
                    </span>
                  </div>

                  {!detail.is_sensitive ? (
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyShareLink(detail.ticket_code, true)
                      }
                      className="inline-flex h-8 w-full shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#E2E0DA] bg-white px-3 text-xs font-medium text-[#161618] hover:bg-[#F0EFEA] sm:w-auto"
                    >
                      {copiedCode === detail.ticket_code ? (
                        <Check className="h-3 w-3 text-[#2F6A4F]" />
                      ) : (
                        <Copy className="h-3 w-3 text-[#85848A]" />
                      )}
                      {copiedCode === detail.ticket_code
                        ? "Copied"
                        : "Copy status link"}
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#722C2C]">
                      <Lock className="h-3 w-3" />
                      Private (not shareable)
                    </span>
                  )}
                </div>

                {manualCopyUrl && (
                  <div className="rounded-md border border-[#E2E0DA] bg-[#F6F5F1] p-2.5 text-xs">
                    <p className="mb-1 text-[#5C5C62]">Copy link manually:</p>
                    <input
                      readOnly
                      value={manualCopyUrl}
                      onFocus={(e) => e.currentTarget.select()}
                      className="w-full rounded border border-[#E2E0DA] bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                  </div>
                )}

                <p className="font-mono text-[11px] text-[#85848A]">
                  {detail.category} · {formatLocationCode(detail.block, detail.floor, detail.room_number)} · {formatDate(detail.created_at)}
                </p>

                <div className="rounded-md border border-[#E2E0DA] bg-[#F6F5F1]/60 p-3.5">
                  <LifecycleStepper status={detail.status} />
                </div>

                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">
                    Description
                  </p>
                  <p className="mt-1 text-sm leading-6 text-[#161618]">
                    {detail.description}
                  </p>
                  {detail.photo_url && (
                    <div className="mt-3">
                      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">
                        Complaint photo
                      </p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={detail.photo_url}
                        alt={`Photo for ${detail.ticket_code}`}
                        className="max-h-60 w-full rounded-md border border-[#E2E0DA] object-contain"
                      />
                    </div>
                  )}
                </div>

                {detail.resolution_remarks && (
                  <div className="rounded-md border border-[#C5D6D4] border-l-2 border-l-[#1C4946] bg-[#EBF1F0] p-3 text-xs text-[#1C4946]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider">
                      Resolution remarks
                    </p>
                    <p className="mt-1 text-sm text-[#161618]">
                      {detail.resolution_remarks}
                    </p>
                  </div>
                )}

                {completionPhotos.length > 0 && (
                  <div>
                    <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">
                      Completion photos
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {completionPhotos.map((u) => (
                        <figure
                          key={u.id}
                          className="overflow-hidden rounded-md border border-[#E2E0DA] bg-[#F6F5F1]"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={u.photo_url as string}
                            alt={`Repair update for ${detail.ticket_code}`}
                            className="h-40 w-full object-contain"
                          />
                          <figcaption className="border-t border-[#E2E0DA] px-2.5 py-1.5 font-mono text-[10px] text-[#5C5C62]">
                            {u.author_name} · {formatShortDate(u.created_at)}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                )}

                {detail.rejection_reason && (
                  <div className="rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] p-3 text-xs text-[#722C2C]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider">
                      Rejection reason
                    </p>
                    <p className="mt-1 text-sm">{detail.rejection_reason}</p>
                  </div>
                )}

                {detail.force_close_reason && (
                  <div className="rounded-md border border-[#E4D7BE] border-l-2 border-l-[#9A6E26] bg-[#F7F3EA] p-3 text-xs text-[#5C4415]">
                    <p className="text-[10px] font-semibold uppercase tracking-wider">
                      Force close reason
                    </p>
                    <p className="mt-1 text-sm">{detail.force_close_reason}</p>
                  </div>
                )}

                {detail.status === "AWAITING_VERIFICATION" &&
                  detail.reporter_id === user.id && (
                    <div className="space-y-3 rounded-md border border-[#C5D6D4] bg-[#EBF1F0]/60 p-4">
                      <div>
                        <h3 className="text-sm font-semibold text-[#161618]">
                          Verify resolution
                        </h3>
                        <p className="text-xs text-[#5C5C62]">
                          Close if resolved, or reopen with a reason if the issue persists.
                        </p>
                      </div>

                      <input
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Optional confirmation note"
                        className="h-9 w-full rounded-md border border-[#E2E0DA] bg-white px-3 text-xs"
                      />
                      <button
                        type="button"
                        disabled={Boolean(actionSaving)}
                        onClick={() => void handleVerifyOrReopen("VERIFY_CLOSE")}
                        className="h-9 w-full rounded-md bg-[#1C4946] px-4 text-xs font-medium text-white hover:bg-[#153835] disabled:opacity-60"
                      >
                        {actionSaving === "VERIFY_CLOSE"
                          ? "Closing…"
                          : "Verify & close"}
                      </button>

                      <div className="border-t border-[#C5D6D4] pt-3">
                        <textarea
                          value={reopenReason}
                          onChange={(e) => setReopenReason(e.target.value)}
                          placeholder="Mandatory reason to reopen (min 5 chars)"
                          className="min-h-14 w-full rounded-md border border-[#E5CEC3] bg-white px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={
                            reopenReason.trim().length < 5 ||
                            Boolean(actionSaving)
                          }
                          onClick={() => void handleVerifyOrReopen("REOPEN")}
                          className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-[#E5CEC3] bg-[#F8EFEA] px-4 text-xs font-medium text-[#833E1E] hover:bg-[#f1e1d8] disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {actionSaving === "REOPEN"
                            ? "Reopening…"
                            : "Reopen issue"}
                        </button>
                      </div>
                    </div>
                  )}

                {/* Combined Timeline */}
                <div>
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-[#85848A]">
                    Timeline
                  </h3>
                  {combinedTimeline.length === 0 ? (
                    <p className="mt-2 text-xs text-[#5C5C62]">No events yet.</p>
                  ) : (
                    <ol className="mt-2 divide-y divide-[#E2E0DA] border-t border-[#E2E0DA]">
                      {combinedTimeline.map((item) => (
                        <li key={item.id} className="py-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-medium uppercase text-[#5C5C62]">
                                {item.title}
                              </span>
                              {item.status && (
                                <StatusBadge
                                  status={item.status}
                                  className="!px-1.5 !py-0 !text-[10px]"
                                />
                              )}
                            </div>
                            <span className="font-mono text-[10px] text-[#85848A]">
                              {formatDate(item.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-[#161618]">
                            {item.message}
                          </p>
                          <p className="text-[11px] text-[#85848A]">
                            {item.actorLabel}
                          </p>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {detail.reporter_id === user.id && (
                  <form
                    onSubmit={handlePostComment}
                    className="flex flex-col gap-2 border-t border-[#E2E0DA] pt-4 sm:flex-row"
                  >
                    <input
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Add follow-up comment…"
                      className="h-9 flex-1 rounded-md border border-[#E2E0DA] px-3 text-sm outline-none focus:border-[#1C4946]"
                    />
                    <button
                      type="submit"
                      disabled={postingComment || !commentText.trim()}
                      aria-label="Post follow-up comment"
                      className="h-9 shrink-0 rounded-md bg-[#161618] px-4 text-xs font-medium text-white hover:bg-[#2B2B2F] disabled:opacity-50"
                    >
                      {postingComment ? "Posting…" : "Post"}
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
