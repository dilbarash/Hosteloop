import { Building2, ClipboardList } from "lucide-react";

export type PortalTab = "mine" | "hostel";

const TABS = [
  { id: "mine", label: "My tickets", Icon: ClipboardList },
  { id: "hostel", label: "Around the hostel", Icon: Building2 },
] as const;

export function Tabs({
  active,
  onChange,
}: {
  active: PortalTab;
  onChange: (tab: PortalTab) => void;
}) {
  return (
    <nav
      aria-label="Portal sections"
      className="relative grid grid-cols-2 rounded-2xl bg-[#DCE4F0] p-1 sm:w-[26rem]"
    >
      <span
        aria-hidden="true"
        className={`absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white transition-transform duration-300 ease-out motion-reduce:transition-none ${
          active === "hostel" ? "translate-x-full" : ""
        }`}
      />
      {TABS.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-current={active === id ? "page" : undefined}
          onClick={() => onChange(id)}
          className={`relative flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-[#1D4E89] ${
            active === id ? "text-[#142B50]" : "text-[#43536B] hover:text-[#142B50]"
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {label}
        </button>
      ))}
    </nav>
  );
}
