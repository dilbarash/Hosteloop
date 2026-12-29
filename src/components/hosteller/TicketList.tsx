import Image from "next/image";
import { ArrowRight, ChevronRight, Clock, Plus, Search, Users } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { ComplaintView, PublicUser } from "@/types/hostelloop";
import { HostelView } from "./HostelView";
import { stagger } from "./MotionStyles";
import { Notices } from "./Notices";
import { CATEGORY_ICONS, currentState, isOverdue, isPast, ProgressTrack } from "./progress";
import {
  chipClass,
  ErrorNote,
  fieldClass,
  formatDate,
  lightButton,
  outlineOnNavy,
  textLink,
} from "./ui";

export type TicketFilter = "all" | "ready" | "working" | "past";

interface TicketListProps {
  user: PublicUser;
  complaints: ComplaintView[] | null;
  /** Other students' open tickets, plus finished ones this student joined. */
  hostel: ComplaintView[];
  error: string | null;
  filter: TicketFilter;
  query: string;
  onFilter: (filter: TicketFilter) => void;
  onQuery: (query: string) => void;
  onRetry: () => void;
  onNew: () => void;
  onOpen: (id: string) => void;
  onShowHostel: (show: string) => void;
}

const CARD_FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89]";

function TicketCard({
  complaint,
  index,
  onOpen,
}: {
  complaint: ComplaintView;
  index: number;
  onOpen: (id: string) => void;
}) {
  const Icon = CATEGORY_ICONS[complaint.category];
  const ready = complaint.status === "AWAITING_VERIFICATION";
  const overdue = isOverdue(complaint);

  return (
    <li style={stagger(Math.min(index, 8))} className="hl-rise">
      <button
        type="button"
        onClick={() => onOpen(complaint.id)}
        className={`group block w-full rounded-2xl bg-white p-4 text-left transition duration-200 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 hover:shadow-[0_8px_24px_-10px_rgba(20,43,80,0.35)] sm:p-5 ${CARD_FOCUS} ${
          ready ? "ring-2 ring-[#1D4E89]" : "ring-1 ring-[#DCE4F0]"
        }`}
      >
        <span className="flex items-start gap-4">
          {complaint.photo_url ? (
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#E8EEF8]">
              <Image src={complaint.photo_url} alt="" fill sizes="56px" unoptimized className="object-cover" />
            </span>
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#1D4E89]">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold break-words text-[#142B50]">
              {complaint.title}
            </span>
            <span className="mt-1 block text-sm break-words text-[#43536B]">
              {currentState(complaint)}
            </span>
          </span>
          <ChevronRight
            className="mt-1 h-5 w-5 shrink-0 text-[#5B6B82] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </span>

        <span className="mt-4 block">
          <ProgressTrack status={complaint.status} />
        </span>

        <span className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#5B6B82]">
          <StatusBadge status={complaint.status} />
          <span>{complaint.ticket_code}</span>
          <span>Room {complaint.room_number}</span>
          {complaint.affected_count > 1 ? (
            <span className="inline-flex items-center gap-1">
              <Users className="h-4 w-4" aria-hidden="true" />
              {complaint.affected_count} affected
            </span>
          ) : null}
          {complaint.due_at && !ready ? (
            <span
              className={`inline-flex items-center gap-1 ${overdue ? "font-semibold text-rose-700" : ""}`}
            >
              <Clock className="h-4 w-4" aria-hidden="true" />
              {overdue ? "Was due" : "Due"} {formatDate(complaint.due_at)}
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

function PastRow({
  complaint,
  onOpen,
}: {
  complaint: ComplaintView;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(complaint.id)}
        className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-1 py-3 text-left hover:bg-[#E8EEF8] ${CARD_FOCUS}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-[#142B50]">
            {complaint.title}
          </span>
          <span className="block truncate text-sm text-[#5B6B82]">{currentState(complaint)}</span>
        </span>
        <StatusBadge status={complaint.status} />
      </button>
    </li>
  );
}

function headline(ready: number, open: number): { title: string; body: string } {
  if (ready > 0) {
    return {
      title: ready === 1 ? "A repair is ready for you to check" : `${ready} repairs are ready for you to check`,
      body: "Take a look at the work. If it holds up, close the ticket. If not, send it back.",
    };
  }
  if (open > 0) {
    return {
      title: open === 1 ? "You have 1 active ticket" : `You have ${open} active tickets`,
      body: "Pick a yellow window to see who is on it and what happens next.",
    };
  }
  return {
    title: "You have no open tickets",
    body: "When something in your room or corridor stops working, report it and follow the repair here.",
  };
}

export function TicketList({
  user,
  complaints,
  hostel,
  error,
  filter,
  query,
  onFilter,
  onQuery,
  onRetry,
  onNew,
  onOpen,
  onShowHostel,
}: TicketListProps) {
  const rows = complaints ?? [];
  const ready = rows.filter((c) => c.status === "AWAITING_VERIFICATION");
  const working = rows.filter((c) => c.status !== "AWAITING_VERIFICATION" && !isPast(c));
  const past = rows.filter(isPast);
  const joined = hostel
    .filter((c) => c.has_supported)
    .sort((a, b) => Number(isPast(a)) - Number(isPast(b)));

  const filters: Array<{ id: TicketFilter; label: string; rows: ComplaintView[] }> = [
    { id: "all", label: "All", rows },
    { id: "ready", label: "Ready to check", rows: ready },
    { id: "working", label: "Active", rows: working },
    { id: "past", label: "Finished", rows: past },
  ];
  const words = query.trim().toLowerCase();
  const matches = (c: ComplaintView) =>
    !words ||
    [c.title, c.description, c.ticket_code, c.category, c.room_number].some((text) =>
      text.toLowerCase().includes(words)
    );
  const current = [
    ...(filter === "all" || filter === "ready" ? ready : []),
    ...(filter === "all" || filter === "working" ? working : []),
  ].filter(matches);
  const finished = filter === "all" || filter === "past" ? past.filter(matches) : [];
  const copy = headline(ready.length, working.length);

  return (
    <div className="space-y-8">
      <section className="hl-rise grid items-center gap-5 sm:gap-8 overflow-hidden rounded-3xl bg-[#142B50] p-5 text-white sm:p-8 xl:grid-cols-[1fr_minmax(0,26rem)]">
        <div>
          {complaints === null ? (
            <h2 className="text-2xl leading-tight font-bold tracking-tight sm:text-4xl">
              {error ? "Your tickets didn't load" : "Checking on your repairs…"}
            </h2>
          ) : (
            <>
              <h2 className="max-w-lg text-2xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
                {copy.title}
              </h2>
              <p className="mt-3 hidden max-w-md text-base leading-relaxed text-blue-100 sm:block">{copy.body}</p>
            </>
          )}
          <div className="mt-4 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:flex-wrap">
            {ready.length > 0 ? (
              <button type="button" onClick={() => onOpen(ready[0].id)} className={lightButton}>
                Check the repair
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onNew}
              className={ready.length > 0 ? outlineOnNavy : lightButton}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Report a problem
            </button>
          </div>
        </div>
        <HostelView
          user={user}
          complaints={rows}
          hostel={hostel.filter((c) => !isPast(c))}
          onOpen={onOpen}
          onShowBlock={onShowHostel}
        />
      </section>

      {error ? (
        <ErrorNote>
          {error}{" "}
          <button type="button" onClick={onRetry} className={textLink}>
            Reload tickets
          </button>
        </ErrorNote>
      ) : null}

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-8">
          <section>
            <h2 className="text-lg font-bold text-[#142B50]">Your tickets</h2>
            {rows.length > 0 ? (
              <div className="mt-3 space-y-3">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#5B6B82]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Search your tickets"
                    placeholder="Search by problem, ticket code or room"
                    value={query}
                    onChange={(e) => onQuery(e.target.value)}
                    className={`${fieldClass} mt-0! pl-10!`}
                  />
                </div>
                <div role="group" aria-label="Filter your tickets" className="flex flex-wrap gap-2">
                  {filters.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={filter === f.id}
                      onClick={() => onFilter(f.id)}
                      className={chipClass}
                    >
                      {f.label} {f.rows.length}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {complaints === null && !error ? (
              <div role="status" className="mt-3 space-y-3">
                <span className="sr-only">Loading your tickets</span>
                <div className="h-36 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
                <div className="h-36 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
              </div>
            ) : null}
            {complaints && current.length + finished.length === 0 ? (
              <p className="mt-3 rounded-2xl border border-dashed border-[#B9C8DD] px-5 py-8 text-center text-sm text-[#5B6B82]">
                {rows.length === 0 ? "You haven't reported anything yet." : "No tickets match."}
              </p>
            ) : null}
            <ul className="mt-4 space-y-3">
              {current.map((c, i) => (
                <TicketCard key={c.id} complaint={c} index={i} onOpen={onOpen} />
              ))}
            </ul>
          </section>

          {finished.length > 0 ? (
            <section>
              <h2 className="text-lg font-bold text-[#142B50]">Finished</h2>
              <ul className="mt-2 divide-y divide-[#DCE4F0]">
                {finished.map((c) => (
                  <PastRow key={c.id} complaint={c} onOpen={onOpen} />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
        <div className="space-y-8">
          {joined.length > 0 ? (
            <section>
              <h2 className="text-lg font-bold text-[#142B50]">Tickets you joined</h2>
              <ul className="mt-3 space-y-2">
                {joined.slice(0, 4).map((c, i) => (
                  <li key={c.id} style={stagger(i)} className="hl-rise">
                    <a
                      href={`/track/${c.ticket_code}`}
                      target="_blank"
                      rel="noreferrer"
                      className={`block rounded-2xl bg-white p-4 ring-1 ring-[#DCE4F0] hover:ring-[#1D4E89] ${CARD_FOCUS}`}
                    >
                      <span className="block text-sm font-semibold break-words text-[#142B50]">
                        {c.title}
                      </span>
                      <StatusBadge status={c.status} className="mt-2" />
                    </a>
                  </li>
                ))}
              </ul>
              {joined.length > 4 ? (
                <button type="button" onClick={() => onShowHostel("joined")} className={`${textLink} mt-2 min-h-11`}>
                  See all {joined.length}
                </button>
              ) : null}
            </section>
          ) : null}
          <Notices />
        </div>
      </div>
    </div>
  );
}
