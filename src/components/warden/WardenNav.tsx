"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  Megaphone,
  Wrench,
} from "lucide-react";

const items = [
  { href: "/warden", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/warden/complaints", label: "Complaints", icon: ClipboardList, exact: false },
  { href: "/warden/assignments", label: "Assignments", icon: Wrench, exact: false },
  { href: "/warden/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/warden/announcements", label: "Notices", icon: Megaphone, exact: false },
] as const;

export function WardenNav() {
  const pathname = usePathname();

  return (
    <nav
      className="mb-5 flex gap-1 overflow-x-auto border-b border-[#E2E0DA]"
      aria-label="Warden portal"
    >
      {items.map((item) => {
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
              active
                ? "border-[#1C4946] text-[#161618]"
                : "border-transparent text-[#5C5C62] hover:text-[#161618]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
