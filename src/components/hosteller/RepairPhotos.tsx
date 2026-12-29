import { TicketPhoto } from "./TicketPhoto";

/** The student's photo next to the maintainer's, whichever of them exist. */
export function RepairPhotos({ before, after }: { before: string | null; after: string | null }) {
  const photos = [
    { label: "Before", url: before, alt: "The problem as you reported it" },
    { label: "After", url: after, alt: "The completed repair" },
  ].filter((p): p is { label: string; url: string; alt: string } => Boolean(p.url));
  if (photos.length === 0) return null;

  return (
    <div className={`mt-4 grid gap-4 ${photos.length === 2 ? "sm:grid-cols-2" : ""}`}>
      {photos.map((p) => (
        <figure key={p.label} className="min-w-0">
          <figcaption className="text-sm font-semibold text-[#142B50]">{p.label}</figcaption>
          <TicketPhoto url={p.url} alt={p.alt} />
        </figure>
      ))}
    </div>
  );
}
