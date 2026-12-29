"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, History, LayoutDashboard, UserRound } from "lucide-react";
import { SIGNED_OUT_EVENT } from "./api";
import { lightButton } from "./ui";

const ITEMS = [
  { href: "/maintainer", label: "Dashboard", icon: LayoutDashboard },
  { href: "/maintainer/tasks", label: "Tasks", icon: ClipboardList },
  { href: "/maintainer/history", label: "History", icon: History },
  { href: "/maintainer/profile", label: "Profile", icon: UserRound },
] as const;

function useActive() {
  const pathname = usePathname();
  return (href: string) =>
    href === "/maintainer"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
}

/** Underline tabs from tablet size up. */
export function TopNav() {
  const isActive = useActive();
  return (
    <nav
      aria-label="Maintainer portal"
      className="mb-5 hidden gap-1 border-b border-[#E2E0DA] md:flex"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className="-mb-px flex items-center gap-1.5 border-b-2 border-transparent px-3 py-2.5 text-xs font-medium text-[#5C5C62] transition-colors hover:text-[#161618] focus-visible:outline-2 focus-visible:outline-[#1C4946] aria-[current=page]:border-[#1C4946] aria-[current=page]:text-[#161618]"
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** Thumb-reach bar at the bottom of a phone screen. */
export function BottomNav() {
  const isActive = useActive();
  return (
    <nav
      aria-label="Maintainer portal"
      className="hl-thumb fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#E2E0DA] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className="group relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-[#5C5C62] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1C4946] aria-[current=page]:font-semibold aria-[current=page]:text-[#1C4946]"
        >
          <span
            className="absolute inset-x-4 top-0 h-0.5 bg-transparent group-aria-[current=page]:bg-[#1C4946]"
            aria-hidden="true"
          />
          <Icon className="h-4 w-4" aria-hidden="true" />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export function SignedOutNotice() {
  const [signedOut, setSignedOut] = useState(false);
  useEffect(() => {
    const handle = () => setSignedOut(true);
    window.addEventListener(SIGNED_OUT_EVENT, handle);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, handle);
  }, []);
  if (!signedOut) return null;
  return (
    <div
      role="alert"
      className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#253634] bg-[#142322] p-4 text-white"
    >
      <p className="max-w-xl text-xs">
        <span className="block text-sm font-semibold">You&apos;ve been signed out</span>
        Your unsent text is still here. Copy it if you need it, then sign in again.
      </p>
      <button type="button" className={lightButton} onClick={() => window.location.reload()}>
        Sign in
      </button>
    </div>
  );
}
