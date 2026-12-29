import { HOSTEL_BLOCKS } from "@/lib/constants";
import type { ComplaintView, PublicUser } from "@/types/hostelloop";
import { Check } from "lucide-react";
import { stagger } from "./MotionStyles";
import { isPast } from "./progress";

// Fixed positions (percent) so server and client render the same sky.
const STARS = [
  [4, 12], [13, 46], [22, 8], [31, 30], [40, 14], [48, 52], [57, 6], [66, 38], [74, 16], [96, 50],
] as const;

const WINDOWS_PER_FLOOR = 3;
const MIN_TOP_FLOOR = 4;
const MAX_TOP_FLOOR = 7;

interface HostelViewProps {
  user: PublicUser;
  complaints: ComplaintView[];
  /** Open tickets reported by other students. */
  hostel: ComplaintView[];
  onOpen: (id: string) => void;
  onShowBlock: (block: string) => void;
}

/**
 * The hostel at night. Bright windows are the student's open tickets, on the
 * block and floor they were reported for. Soft blue ones are other students'.
 */
export function HostelView({ user, complaints, hostel, onOpen, onShowBlock }: HostelViewProps) {
  const open = complaints.filter((c) => !isPast(c));
  const topFloor = Math.min(
    MAX_TOP_FLOOR,
    Math.max(MIN_TOP_FLOOR, user.floor ?? 0, ...open.map((c) => c.floor), ...hostel.map((c) => c.floor))
  );
  const floors = Array.from({ length: topFloor + 1 }, (_, i) => topFloor - i);
  // Floors above the drawn roof share the top row, which is then labelled "7+".
  const grouped =
    (user.floor ?? 0) > topFloor || [...open, ...hostel].some((c) => c.floor > topFloor);
  const homeFloor = user.floor === null ? null : Math.min(user.floor, topFloor);
  const onFloor = (rows: ComplaintView[], block: string, floor: number) =>
    rows.filter((c) => c.block === block && Math.min(c.floor, topFloor) === floor);

  return (
    <div>
      <div className="relative h-10 sm:h-14" aria-hidden="true">
        {STARS.map(([left, top], i) => (
          <span
            key={left}
            style={{ ...stagger(i), left: `${left}%`, top: `${top}%` }}
            className={`hl-star absolute rounded-full bg-white ${i % 3 === 0 ? "h-1 w-1" : "h-0.5 w-0.5"}`}
          />
        ))}
        <span className="absolute top-0 right-[10%] h-8 w-8 rounded-full shadow-[inset_-9px_3px_0_0_#FDE9A9]" />
      </div>
      <div className="flex items-end gap-2 sm:gap-3">
        <div className="w-5 shrink-0 pb-1.5 text-right text-xs text-blue-200 sm:pb-2" aria-hidden="true">
          {floors.map((floor) => (
            <span key={floor} className="flex h-6 items-center justify-end sm:h-8">
              {grouped && floor === topFloor ? `${floor}+` : floor}
            </span>
          ))}
        </div>
        {HOSTEL_BLOCKS.map((block, blockIndex) => (
          <div key={block} style={stagger(blockIndex)} className="hl-tower min-w-0 flex-1">
            <div className="mx-auto h-2 w-1/3 rounded-t-sm bg-[#1D4E89]" />
            <div className="rounded-t-md bg-[#1D4E89] p-1.5 sm:p-2">
              {floors.map((floor) => {
                const tickets = onFloor(open, block, floor);
                const others = onFloor(hostel, block, floor).slice(
                  0,
                  Math.max(0, WINDOWS_PER_FLOOR - tickets.length)
                );
                const home = user.block === block && homeFloor === floor;
                const dark = Math.max(0, WINDOWS_PER_FLOOR - tickets.length - others.length);
                return (
                  <div
                    key={floor}
                    className={`flex h-6 gap-1 rounded-sm p-0.5 sm:h-8 sm:gap-1.5 sm:p-1 ${
                      home ? "bg-white/20" : ""
                    }`}
                  >
                    {tickets.map((ticket) => {
                      const ready = ticket.status === "AWAITING_VERIFICATION";
                      const name = `${ticket.title}, block ${ticket.block}, floor ${ticket.floor}`;
                      return (
                        <button
                          key={ticket.id}
                          style={stagger(open.indexOf(ticket))}
                          type="button"
                          title={name}
                          aria-label={`Open ticket: ${name}`}
                          onClick={() => onOpen(ticket.id)}
                          className={`hl-light flex h-full min-w-0 flex-1 items-center justify-center rounded-[3px] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none ${
                            ready
                              ? "bg-white shadow-[0_0_14px_3px_rgba(255,255,255,0.65)]"
                              : "bg-amber-300 shadow-[0_0_10px_1px_rgba(252,211,77,0.55)]"
                          }`}
                        >
                          {ready ? (
                            <Check className="h-3.5 w-3.5 shrink-0 stroke-[3] text-[#142B50]" aria-hidden="true" />
                          ) : null}
                        </button>
                      );
                    })}
                    {others.map((ticket) => {
                      const name = `${ticket.title}, reported by another student in block ${block}, floor ${ticket.floor}`;
                      return (
                        <button
                          key={ticket.id}
                          type="button"
                          title={name}
                          aria-label={`Show block ${block}: ${name}`}
                          onClick={() => onShowBlock(block)}
                          style={stagger(open.length + others.indexOf(ticket) + blockIndex * 2)}
                          className="hl-light h-full min-w-0 flex-1 rounded-[3px] border-2 border-[#8FB4E3] bg-[#8FB4E3]/25 transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
                        />
                      );
                    })}
                    {Array.from({ length: dark }, (_, i) => (
                      <span
                        key={i}
                        aria-hidden="true"
                        className="h-full min-w-0 flex-1 rounded-[3px] bg-[#142B50]/70"
                      />
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="ml-7 h-1 rounded-full sm:ml-8 bg-[#8FB4E3]/50" />
      <div className="mt-1.5 ml-7 flex gap-2 text-center text-xs text-blue-100 sm:ml-8 sm:gap-3">
        {HOSTEL_BLOCKS.map((block) => (
          <span key={block} className="flex-1">
            Block {block}
          </span>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-blue-100">
        <li className="flex items-center gap-1.5">
          <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] bg-white">
            <Check className="h-3 w-3 stroke-[3] text-[#142B50]" aria-hidden="true" />
          </span> Ready to check
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-amber-300" /> Active
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] border-2 border-[#8FB4E3] bg-[#8FB4E3]/25" /> Other students
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[2px] bg-white/25" /> Your floor
        </li>
      </ul>
    </div>
  );
}
