import type { ComplaintView } from "@/types/hostelloop";
import { floorName } from "./tasks";

/** Block, floor and room in large type, for reading while walking. */
export function PlaceFacts({ task }: { task: ComplaintView }) {
  return (
    <dl className="mt-4 grid grid-cols-[auto_auto_1fr] gap-x-7 text-sm">
      {[
        ["Block", task.block],
        ["Floor", floorName(task.floor).replace(/^Floor | floor$/, "")],
        ["Room", task.room_number || "Not given"],
      ].map(([term, value]) => (
        <div key={term} className="min-w-0">
          <dt className="text-[#B7C2C0]">{term}</dt>
          <dd className="text-xl font-bold break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
