"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { ComplaintView, PublicUser } from "@/types/hostelloop";
import { errorText, SIGNED_OUT_EVENT, listHostelComplaints, listMyComplaints } from "./api";
import { ComplaintForm } from "./ComplaintForm";
import { HostelFeed } from "./HostelFeed";
import { MotionStyles } from "./MotionStyles";
import { currentState, isPast } from "./progress";
import { Tabs } from "./Tabs";
import { TicketDetail } from "./TicketDetail";
import { TicketList, type TicketFilter } from "./TicketList";
import { Toasts, type Toast } from "./Toasts";
import { lightButton } from "./ui";
import { usePolling } from "./usePolling";

const HOME = "/hosteller";
const MAX_TOASTS = 3;

function goTo(url: string) {
  // Native history keeps Back/refresh working without a server round trip.
  window.history.pushState(null, "", url);
  window.scrollTo(0, 0);
}

export function HostellerPortal({ user }: { user: PublicUser }) {
  const searchParams = useSearchParams();
  const ticketId = searchParams.get("ticket");
  const view = searchParams.get("view");
  const fromId = searchParams.get("from");

  const [complaints, setComplaints] = useState<ComplaintView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hostel, setHostel] = useState<ComplaintView[] | null>(null);
  const [hostelError, setHostelError] = useState<string | null>(null);
  const [justCreatedId, setJustCreatedId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [signedOut, setSignedOut] = useState(false);
  const [filter, setFilter] = useState<TicketFilter>("all");
  const [query, setQuery] = useState("");

  // Last version seen per ticket, used to spot changes made by staff.
  const seen = useRef<Map<string, ComplaintView> | null>(null);

  const loadMine = useCallback(async (signal?: AbortSignal, background = false) => {
    try {
      const rows = await listMyComplaints(signal);
      if (signal?.aborted) return;
      const previous = seen.current;
      const merged = rows.map((row) => {
        const known = previous?.get(row.id);
        // Ignore a slow response that predates the student's own action.
        return known && known.version > row.version ? known : row;
      });
      const changed = merged.filter((row) => {
        const known = previous?.get(row.id);
        return known !== undefined && known.status !== row.status;
      });
      seen.current = new Map(merged.map((row) => [row.id, row]));
      setComplaints(merged);
      setError(null);
      if (changed.length > 0) {
        setToasts((current) =>
          [
            ...current.filter((t) => !changed.some((row) => row.id === t.ticketId)),
            ...changed.map((row) => ({
              id: `${row.id}-${row.version}`,
              ticketId: row.id,
              title: row.title,
              message: currentState(row),
            })),
          ].slice(-MAX_TOASTS)
        );
      }
    } catch (err) {
      // Keep showing the last good list if a background refresh fails.
      if (!signal?.aborted && !(background && seen.current)) setError(errorText(err));
    }
  }, []);

  const loadHostel = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const rows = await listHostelComplaints(signal);
        if (signal?.aborted) return;
        setHostel(
          rows.filter((c) => c.reporter_id !== user.id && (!isPast(c) || c.has_supported))
        );
        setHostelError(null);
      } catch (err) {
        if (!signal?.aborted) setHostelError(errorText(err));
      }
    },
    [user.id]
  );

  // The hostel-wide list is large, so only fetch it on screens that show it.
  const screen = ticketId ?? (view === "new" ? "new" : "list");
  usePolling(loadMine, !signedOut);
  usePolling(loadHostel, !signedOut && screen === "list");

  // Catch up straight away when the student moves between screens.
  const shownScreen = useRef(screen);
  const screenRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shownScreen.current === screen) return;
    shownScreen.current = screen;
    // Put keyboard and screen reader users at the start of the new screen.
    screenRef.current?.focus({ preventScroll: true });
    const controller = new AbortController();
    void (async () => {
      await loadMine(controller.signal, true);
    })();
    return () => controller.abort();
  }, [screen, loadMine]);

  useEffect(() => {
    const handle = () => setSignedOut(true);
    window.addEventListener(SIGNED_OUT_EVENT, handle);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, handle);
  }, []);

  const forgetCreated = useCallback(() => setJustCreatedId(null), []);

  /** Record a change the student made, so it isn't announced as news. */
  function remember(updated: ComplaintView) {
    seen.current = new Map(seen.current ?? []).set(updated.id, updated);
    setComplaints((rows) => rows?.map((r) => (r.id === updated.id ? updated : r)) ?? rows);
  }

  const openTicket = (id: string) => goTo(`${HOME}?ticket=${id}`);
  const goHome = () => goTo(HOME);

  function renderScreen() {
    if (ticketId) {
      return (
        <TicketDetail
          key={ticketId}
          id={ticketId}
          userId={user.id}
          justCreated={ticketId === justCreatedId}
          onBack={goHome}
          onSeen={forgetCreated}
          onChanged={remember}
          onReportAgain={(id) => goTo(`${HOME}?view=new&from=${id}`)}
        />
      );
    }

    if (view === "new") {
      const source = fromId ? complaints?.find((c) => c.id === fromId) : undefined;
      // Wait for the list so the copied ticket can fill in the form.
      if (fromId && complaints === null && !error) {
        return (
          <div role="status" className="h-60 rounded-3xl bg-[#DCE4F0] motion-safe:animate-pulse">
            <span className="sr-only">Loading form</span>
          </div>
        );
      }
      return (
        <ComplaintForm
          key={fromId ?? "blank"}
          user={user}
          source={source}
          activeCount={(complaints ?? []).filter((c) => !isPast(c)).length}
          onCancel={goHome}
          onCreated={(complaint) => {
            setJustCreatedId(complaint.id);
            // Replace the form entry so Back doesn't return to a submitted form.
            window.history.replaceState(null, "", `${HOME}?ticket=${complaint.id}`);
            window.scrollTo(0, 0);
          }}
        />
      );
    }

    const tab = view === "hostel" ? "hostel" : "mine";
    return (
      <div className="space-y-6">
        <Tabs
          active={tab}
          onChange={(next) => goTo(next === "hostel" ? `${HOME}?view=hostel` : HOME)}
        />
        {tab === "hostel" ? (
          <HostelFeed
            user={user}
            tickets={hostel}
            error={hostelError}
            filter={searchParams.get("show") ?? "all"}
            onFilter={(show) =>
              window.history.replaceState(null, "", `${HOME}?view=hostel&show=${show}`)
            }
            onRetry={() => void loadHostel()}
            onJoined={(id, affectedCount) =>
              setHostel(
                (rows) =>
                  rows?.map((r) =>
                    r.id === id ? { ...r, has_supported: true, affected_count: affectedCount } : r
                  ) ?? rows
              )
            }
          />
        ) : (
          <TicketList
            user={user}
            complaints={complaints}
            hostel={hostel ?? []}
            error={error}
            filter={filter}
            query={query}
            onFilter={setFilter}
            onQuery={setQuery}
            onRetry={() => void loadMine()}
            onNew={() => goTo(`${HOME}?view=new`)}
            onOpen={openTicket}
            onShowHostel={(show) => goTo(`${HOME}?view=hostel&show=${show}`)}
          />
        )}
      </div>
    );
  }

  return (
    <>
      <MotionStyles />
      {signedOut ? (
        <div
          role="alert"
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#142B50] p-5 text-white"
        >
          <p className="max-w-xl text-sm">
            <span className="block text-base font-semibold">You&apos;ve been signed out</span>
            Sign in again to continue. If you were writing a report, its text is saved in this tab
            unless you marked it private. Photos need to be added again.
          </p>
          {/* A full page load, so the signed-out page state is dropped. */}
          <button type="button" className={lightButton} onClick={() => window.location.reload()}>
            Sign in
          </button>
        </div>
      ) : null}
      <div ref={screenRef} tabIndex={-1} className="outline-none">
        {renderScreen()}
      </div>
      <Toasts
        toasts={toasts}
        onDismiss={(id) => setToasts((all) => all.filter((t) => t.id !== id))}
        onOpen={(toast) => {
          setToasts((all) => all.filter((t) => t.id !== toast.id));
          openTicket(toast.ticketId);
        }}
      />
    </>
  );
}
