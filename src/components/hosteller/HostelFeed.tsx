"use client";

import { useState } from "react";
import { Check, ExternalLink, Loader2, Users } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { HOSTEL_BLOCKS } from "@/lib/constants";
import type { ComplaintView, PublicUser } from "@/types/hostelloop";
import { errorText, supportComplaint } from "./api";
import { stagger } from "./MotionStyles";
import { CATEGORY_ICONS, isPast, ProgressTrack } from "./progress";
import { chipClass, ErrorNote, secondaryButton, textLink } from "./ui";

interface HostelFeedProps {
  user: PublicUser;
  /** Other students' open tickets, plus finished ones this student joined. */
  tickets: ComplaintView[] | null;
  error: string | null;
  filter: string;
  onFilter: (filter: string) => void;
  onJoined: (id: string, affectedCount: number) => void;
  onRetry: () => void;
}

function FeedCard({
  ticket,
  index,
  onJoined,
}: {
  ticket: ComplaintView;
  index: number;
  onJoined: (id: string, affectedCount: number) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const Icon = CATEGORY_ICONS[ticket.category];

  async function join() {
    setSaving(true);
    setError(null);
    try {
      const result = await supportComplaint(ticket.id);
      onJoined(ticket.id, result.affected_count);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li
      style={stagger(Math.min(index, 8))}
      className="hl-rise flex flex-col rounded-2xl bg-white p-5 ring-1 ring-[#DCE4F0]"
    >
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#1D4E89]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h3 className="font-semibold break-words text-[#142B50]">{ticket.title}</h3>
          <p className="mt-0.5 text-sm text-[#5B6B82]">
            Block {ticket.block}, floor {ticket.floor}
          </p>
        </div>
      </div>
      <div className="mt-4">
        <ProgressTrack status={ticket.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-[#43536B]">
        <StatusBadge status={ticket.status} />
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span key={ticket.affected_count} className="hl-pop inline-block font-semibold">
            {ticket.affected_count}
          </span>
          affected
        </span>
      </div>
      {error ? (
        <div className="mt-3">
          <ErrorNote>{error}</ErrorNote>
        </div>
      ) : null}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
        {ticket.has_supported ? (
          <span className="hl-pop inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800">
            <Check className="h-4 w-4" aria-hidden="true" />
            You joined this
          </span>
        ) : (
          <button type="button" disabled={saving} onClick={() => void join()} className={secondaryButton}>
            {saving ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
            I have this issue too
          </button>
        )}
        <a
          href={`/track/${ticket.ticket_code}`}
          target="_blank"
          rel="noreferrer"
          className={`${textLink} inline-flex min-h-11 items-center gap-1.5`}
        >
          Track {ticket.ticket_code}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}

export function HostelFeed({
  user,
  tickets,
  error,
  filter,
  onFilter,
  onJoined,
  onRetry,
}: HostelFeedProps) {
  const [announcement, setAnnouncement] = useState("");
  const joinedOrOpen = tickets ?? [];
  const all = joinedOrOpen.filter((t) => !isPast(t));
  const filters = [
    { id: "all", label: "Everywhere", rows: all },
    { id: "joined", label: "Joined", rows: joinedOrOpen.filter((t) => t.has_supported) },
    ...(user.floor !== null && user.block
      ? [
          {
            id: "floor",
            label: "My floor",
            rows: all.filter((t) => t.block === user.block && t.floor === user.floor),
          },
        ]
      : []),
    ...HOSTEL_BLOCKS.map((b) => ({
      id: b as string,
      label: `Block ${b}`,
      rows: all.filter((t) => t.block === b),
    })),
  ];
  const active = filters.find((f) => f.id === filter) ?? filters[0];

  return (
    <section>
      <h2 className="text-3xl font-bold tracking-tight text-[#142B50]">Around the hostel</h2>
      <p className="mt-1.5 max-w-xl text-[#43536B]">
        Open problems other students have reported. If one affects you, join it so the warden sees
        how many people are waiting.
      </p>

      <p role="status" className="sr-only">
        {announcement}
      </p>

      <div role="group" aria-label="Filter by place" className="mt-5 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={f.id === active.id}
            onClick={() => onFilter(f.id)}
            className={chipClass}
          >
            {f.label} {tickets ? f.rows.length : ""}
          </button>
        ))}
      </div>

      {error ? (
        <div className="mt-5">
          <ErrorNote>
            {error}{" "}
            <button type="button" onClick={onRetry} className={textLink}>
              Reload hostel tickets
            </button>
          </ErrorNote>
        </div>
      ) : null}

      {tickets === null && !error ? (
        <div role="status" className="mt-5 grid gap-4 md:grid-cols-2">
          <span className="sr-only">Loading hostel tickets</span>
          <div className="h-52 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
          <div className="h-52 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
        </div>
      ) : null}

      {tickets && active.rows.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-[#B9C8DD] px-5 py-10 text-center text-sm text-[#5B6B82]">
          {active.id === "joined"
            ? "You haven't joined any tickets yet."
            : "No open problems from other students here."}
        </p>
      ) : null}

      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {active.rows.map((t, i) => (
          <FeedCard key={t.id} ticket={t} index={i} onJoined={(id, count) => {
              onJoined(id, count);
              setAnnouncement(`You joined ${t.ticket_code}. ${count} people are affected.`);
            }}
          />
        ))}
      </ul>
    </section>
  );
}
