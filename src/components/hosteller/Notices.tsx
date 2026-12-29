"use client";

import { useCallback, useState } from "react";
import { Pin } from "lucide-react";
import type { AnnouncementView } from "@/types/hostelloop";
import { listNotices } from "./api";
import { formatDate } from "./ui";
import { usePolling } from "./usePolling";

const NOTICE_REFRESH_MS = 5 * 60_000;

export function Notices() {
  const [notices, setNotices] = useState<AnnouncementView[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    try {
      const rows = await listNotices(signal);
      if (signal.aborted) return;
      setNotices(rows);
      setFailed(false);
    } catch {
      if (!signal.aborted) setFailed(true);
    }
  }, []);
  usePolling(load, true, NOTICE_REFRESH_MS);

  return (
    <aside>
      <h2 className="text-lg font-bold text-[#142B50]">Notices</h2>
      {failed && notices === null ? (
        <p className="mt-3 text-sm text-[#5B6B82]">
          Notices didn&apos;t load. Refresh the page to try again.
        </p>
      ) : notices === null ? (
        <div className="mt-3 h-40 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
      ) : notices.length === 0 ? (
        <p className="mt-3 text-sm text-[#5B6B82]">No notices from the warden right now.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#D3DEED] rounded-2xl bg-[#E8EEF8] px-5">
          {notices.map((notice) => (
            <li key={notice.id} className="py-4">
              <h3 className="flex items-start gap-2 text-sm font-semibold break-words text-[#142B50]">
                {notice.is_pinned ? (
                  <Pin className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4E89]" aria-label="Pinned" />
                ) : null}
                {notice.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed break-words whitespace-pre-line text-[#43536B]">
                {notice.body}
              </p>
              <p className="mt-2 text-xs text-[#5B6B82]">
                {notice.created_by_name}, {formatDate(notice.created_at)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
