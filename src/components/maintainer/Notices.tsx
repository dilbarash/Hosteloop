"use client";

import { Pin } from "lucide-react";
import { usePortal } from "./store";
import { formatDate, headingClass, textLink } from "./ui";

const SHOWN = 2;

export function Notices({ userId }: { userId: string }) {
  const { store, notices: loaded, noticesFailed, now } = usePortal(userId);
  const notices = loaded
    ?.filter((n) => !n.expires_at || Date.parse(n.expires_at) > now)
    .toSorted((a, b) => Number(b.is_pinned) - Number(a.is_pinned));

  const list = (items: NonNullable<typeof notices>) => (
    <ul className="divide-y divide-[#D3DEED]">
      {items.map((notice) => (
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
  );

  return (
    <aside id="notices" className="scroll-mt-24">
      <h2 className={headingClass}>Notices</h2>
      {!notices && noticesFailed ? (
        <p className="mt-3 text-sm text-[#43536B]">
          Notices didn&apos;t load.{" "}
          <button type="button" onClick={() => void store.refresh(true)} className={textLink}>
            Try again
          </button>
        </p>
      ) : !notices ? (
        <div className="mt-3 h-40 rounded-2xl bg-[#E1E8F2] motion-safe:animate-pulse" />
      ) : notices.length === 0 ? (
        <p className="mt-3 text-sm text-[#5B6B82]">No notices from the warden right now.</p>
      ) : (
        <div className="mt-3 rounded-2xl bg-[#E8EEF8] px-5">
          {list(notices.slice(0, SHOWN))}
          {notices.length > SHOWN ? (
            <details className="border-t border-[#D3DEED]">
              <summary className={`${textLink} min-h-11 cursor-pointer py-3`}>
                {notices.length - SHOWN} more
              </summary>
              {list(notices.slice(SHOWN))}
            </details>
          ) : null}
        </div>
      )}
    </aside>
  );
}
