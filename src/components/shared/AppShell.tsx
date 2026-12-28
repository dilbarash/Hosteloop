"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertCircle,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  ShieldCheck,
  Wrench,
  X,
} from "lucide-react";
import {
  APP_NAME,
  EMERGENCY_DISCLAIMER,
  ROLE_LABELS,
} from "@/lib/constants";
import type { PublicUser, UserRole } from "@/types/hostelloop";

interface NavItem {
  label: string;
  href: string;
  iconKey: "dashboard" | "complaints" | "announcements" | "tasks";
}

const NAV_ITEMS_BY_ROLE: Record<UserRole, NavItem[]> = {
  HOSTELLER: [
    { label: "Student Portal", href: "/hosteller", iconKey: "dashboard" },
  ],
  WARDEN: [
    { label: "Warden Console", href: "/warden", iconKey: "dashboard" },
  ],
  MAINTAINER: [
    { label: "Assigned Tasks", href: "/maintainer", iconKey: "tasks" },
  ],
};

function NavIcon({ iconKey }: { iconKey: NavItem["iconKey"] }) {
  switch (iconKey) {
    case "complaints":
      return <ClipboardList className="h-4 w-4 shrink-0" />;
    case "announcements":
      return <Megaphone className="h-4 w-4 shrink-0" />;
    case "tasks":
      return <Wrench className="h-4 w-4 shrink-0" />;
    default:
      return <LayoutDashboard className="h-4 w-4 shrink-0" />;
  }
}

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  HOSTELLER: "bg-[#E8EEF8] text-[#142B50]",
  WARDEN: "bg-amber-100 text-amber-900",
  MAINTAINER: "bg-emerald-100 text-emerald-900",
};

interface AppShellProps {
  user: PublicUser;
  pageTitle?: string;
  pageSubtitle?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  user,
  pageTitle,
  pageSubtitle,
  headerActions,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = NAV_ITEMS_BY_ROLE[user.role];

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#142B50] text-white">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
        <Link
          href={navItems[0]?.href ?? "/login"}
          className="flex items-center gap-2.5"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D4E89] text-white shadow-sm ring-1 ring-white/15">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-bold tracking-tight leading-none">
              {APP_NAME}
            </p>
            <p className="mt-0.5 text-[11px] text-blue-200">
              Campus Maintenance
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-blue-100 hover:bg-white/10 lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Role indicator */}
      <div className="px-4 pt-5 pb-2">
        <div className="rounded-xl bg-white/8 px-3.5 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-white">
              {user.full_name}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${ROLE_BADGE_STYLES[user.role]}`}
            >
              {ROLE_LABELS[user.role]}
            </span>
            {user.department ? (
              <span className="text-[11px] text-blue-200">{user.department}</span>
            ) : user.room_number ? (
              <span className="text-[11px] text-blue-200">
                Room {user.room_number}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-3" aria-label="Main navigation">
        {navItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#1D4E89] text-white shadow-sm"
                  : "text-blue-100 hover:bg-white/10 hover:text-white"
              }`}
            >
              <NavIcon iconKey={item.iconKey} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sign out */}
      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-blue-100 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-60"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F1F4F8]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            className="fixed inset-0 bg-[#0F1E36]/50 backdrop-blur-[1px]"
            aria-label="Close menu backdrop"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-[#DCE4F0] bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE4F0] text-[#142B50] hover:bg-[#E8EEF8] lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold text-[#142B50] sm:text-xl">
                  {pageTitle ?? `${ROLE_LABELS[user.role]} Portal`}
                </h1>
                {pageSubtitle ? (
                  <p className="truncate text-xs text-[#5B6B82] sm:text-sm">
                    {pageSubtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2.5">
              {headerActions}
              <span
                className={`hidden rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${ROLE_BADGE_STYLES[user.role]}`}
              >
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>

        {/* Emergency disclaimer footer */}
        <footer className="border-t border-[#DCE4F0] bg-white">
          <div className="mx-auto flex max-w-7xl items-start gap-2.5 px-4 py-3.5 text-xs text-[#5B6B82] sm:items-center sm:px-6">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 sm:mt-0" />
            <p>{EMERGENCY_DISCLAIMER}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
