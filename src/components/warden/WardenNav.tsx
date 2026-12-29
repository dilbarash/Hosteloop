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
  { href: "/warden", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/warden/complaints", label: "Complaints", icon: ClipboardList, exact: false },
  { href: "/warden/assignments", label: "Assignments", icon: Wrench, exact: false },
  { href: "/warden/analytics", label: "Analytics", icon: BarChart3, exact: false },
  { href: "/warden/announcements", label: "Announcements", icon: Megaphone, exact: false },
] as const;

export function WardenNav() {
  const pathname = usePathname();

  return (
    <nav
      className="mb-6 flex gap-2 overflow-x-auto border-b border-[#DCE4F0] pb-3"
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
            className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
              active
                ? "bg-[#142B50] text-white"
                : "bg-white text-[#5B6B82] ring-1 ring-[#DCE4F0] hover:bg-[#E8EEF8]"
            }`}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
