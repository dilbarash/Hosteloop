"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, History, LayoutDashboard, UserRound } from "lucide-react";
import { SIGNED_OUT_EVENT } from "./api";
import { lightButton } from "./ui";

const ITEMS = [
  { href: "/maintainer", label: "Dashboard", icon: LayoutDashboard },
  { href: "/maintainer/tasks", label: "My Tasks", icon: ClipboardList },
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

/** Tabs across the top from tablet size up. */
export function TopNav() {
  const isActive = useActive();
  return (
    <nav
      aria-label="Maintainer portal"
      className="mb-6 hidden w-fit gap-1 rounded-2xl bg-[#DCE4F0] p-1 md:flex"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className="flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-[#43536B] transition-colors hover:text-[#142B50] focus-visible:outline-2 focus-visible:outline-[#1D4E89] aria-[current=page]:bg-white aria-[current=page]:text-[#142B50]"
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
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
      className="hl-thumb fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[#DCE4F0] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={isActive(href) ? "page" : undefined}
          className="group flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-[#5B6B82] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#1D4E89] aria-[current=page]:font-semibold aria-[current=page]:text-[#142B50]"
        >
          <span className="flex h-7 w-14 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-[#142B50] group-aria-[current=page]:text-white">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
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
      className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#142B50] p-5 text-white"
    >
      <p className="max-w-xl text-sm">
        <span className="block text-base font-semibold">You&apos;ve been signed out</span>
        Your unsent text is still here. Copy it if you need it, then sign in again.
      </p>
      <button type="button" className={lightButton} onClick={() => window.location.reload()}>
        Sign in
      </button>
    </div>
  );
}
