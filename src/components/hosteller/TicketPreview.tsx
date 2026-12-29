import Image from "next/image";
import { Lock } from "lucide-react";
import type { ComplaintCategory } from "@/types/hostelloop";
import { CATEGORY_ICONS } from "./progress";

interface TicketPreviewProps {
  category: ComplaintCategory | "";
  block: string;
  floor: string;
  room: string;
  title: string;
  urgency: string;
  isPrivate: boolean;
  photoUrl: string | null;
  reporter: string;
}

/** Live picture of the ticket, filled in as the student types. */
export function TicketPreview({
  category,
  block,
  floor,
  room,
  title,
  urgency,
  isPrivate,
  photoUrl,
  reporter,
}: TicketPreviewProps) {
  const Icon = category ? CATEGORY_ICONS[category] : null;
  return (
    <div className="hl-rise overflow-hidden rounded-3xl bg-[#142B50] text-white">
        {photoUrl ? (
          <div className="relative h-36">
            <Image src={photoUrl} alt="" fill sizes="320px" unoptimized className="object-cover" />
          </div>
        ) : null}
        <div className="p-6">
          <div className="flex items-center gap-2 text-sm text-blue-100">
            {Icon ? <Icon key={category} className="hl-pop h-5 w-5" aria-hidden="true" /> : null}
            {category || "Choose a type"}
          </div>
          <p className={`mt-3 text-xl leading-snug font-bold break-words ${title.trim() ? "" : "text-white/45"}`}>
            {title.trim() || "Your problem in one line"}
          </p>
        </div>
        {/* Tear line between the ticket and its stub */}
        <div className="relative border-t-2 border-dashed border-white/25">
          <span className="absolute -top-2.5 -left-2.5 h-5 w-5 rounded-full bg-[#E8EEF8] xl:bg-[#F1F4F8]" />
          <span className="absolute -top-2.5 -right-2.5 h-5 w-5 rounded-full bg-[#E8EEF8] xl:bg-[#F1F4F8]" />
        </div>
        <dl className="grid grid-cols-3 gap-4 p-6 pb-4">
          {[
            ["Block", block],
            ["Floor", floor],
            ["Room", room],
          ].map(([term, value]) => (
            <div key={term} className="min-w-0">
              <dt className="text-xs text-blue-200">{term}</dt>
              <dd className="truncate text-2xl font-bold">{value || "?"}</dd>
            </div>
          ))}
        </dl>
        <p className="px-6 pb-6 text-sm text-blue-100">
          {urgency} urgency, reported by {reporter}
          {isPrivate ? (
            <span className="mt-2 flex items-center gap-1.5 font-medium text-white">
              <Lock className="h-4 w-4" aria-hidden="true" /> Private
            </span>
          ) : null}
        </p>
      </div>
  );
}
