import Image from "next/image";

export function TicketPhoto({ url, alt }: { url: string; alt: string }) {
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mt-4 block w-fit rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4E89]">
      <Image
        src={url}
        alt={alt}
        width={640}
        height={480}
        unoptimized
        className="h-auto max-h-80 w-auto max-w-full rounded-2xl"
      />
    </a>
  );
}
