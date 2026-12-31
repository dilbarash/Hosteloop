"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  BarChart3,
  AlertCircle,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Plus,
  UserRound,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  APP_NAME,
  EMERGENCY_DISCLAIMER,
  ROLE_LABELS,
} from "@/lib/constants";
import { BrandLogo } from "@/components/shared/BrandLogo";
import type { PublicUser, UserRole } from "@/types/hostelloop";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  exact?: boolean;
  query?: Record<string, string>;
  excludeQuery?: Record<string, string>;
}

const NAV_ITEMS_BY_ROLE: Record<UserRole, NavItem[]> = {
  HOSTELLER: [
    {
      label: "Overview",
      href: "/hosteller",
      icon: LayoutDashboard,
      exact: true,
      excludeQuery: { section: "CAMPUS" },
    },
    {
      label: "My Tickets",
      href: "/hosteller/complaints",
      icon: ClipboardList,
    },
    {
      label: "Floor Issues",
      href: "/hosteller?section=CAMPUS",
      icon: Users,
      exact: true,
      query: { section: "CAMPUS" },
    },
    {
      label: "Notices",
      href: "/hosteller/announcements",
      icon: Megaphone,
    },
    {
      label: "Report an Issue",
      href: "/hosteller/report",
      icon: Plus,
    },
    {
      label: "Profile",
      href: "/hosteller/profile",
      icon: UserRound,
    },
  ],
  WARDEN: [
    { label: "Overview", href: "/warden", icon: LayoutDashboard, exact: true },
    {
      label: "Complaints",
      href: "/warden/complaints",
      icon: ClipboardList,
    },
    { label: "Assignments", href: "/warden/assignments", icon: Wrench },
    { label: "Analytics", href: "/warden/analytics", icon: BarChart3 },
    { label: "Notices", href: "/warden/announcements", icon: Megaphone },
  ],
  MAINTAINER: [
    { label: "Dashboard", href: "/maintainer", icon: LayoutDashboard, exact: true },
    { label: "Tasks", href: "/maintainer/tasks", icon: ClipboardList },
    { label: "History", href: "/maintainer/history", icon: History },
    { label: "Profile", href: "/maintainer/profile", icon: UserRound },
  ],
};

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  HOSTELLER: "bg-[#EBF1F0] text-[#1C4946] border-[#C5D6D4]",
  WARDEN: "bg-[#F6F2E9] text-[#72531F] border-[#E2D8C3]",
  MAINTAINER: "bg-[#EDF4F0] text-[#25553F] border-[#C9DDD2]",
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
  const searchParams = useSearchParams();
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

  const initials = user.full_name
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-[#E2E0DA] bg-white text-[#161618]">
      {/* Brand */}
      <div className="flex items-center justify-between border-b border-[#E2E0DA] px-4 py-4">
        <Link
          href={navItems[0]?.href ?? "/login"}
          className="flex items-center gap-2.5"
          onClick={() => setMobileOpen(false)}
        >
          <BrandLogo className="h-7 w-auto" />
          <div className="min-w-0">
            <p className="text-sm font-semibold tracking-tight leading-none text-[#161618]">
              {APP_NAME}
            </p>
            <p className="mt-0.5 text-[11px] text-[#85848A]">
              Hostel Ops
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-[#5C5C62] hover:bg-[#F0EFEA] lg:hidden"
          aria-label="Close navigation menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-0.5 px-2.5 py-3" aria-label="Main navigation">
        {navItems.map((item) => {
          const itemPath = item.href.split("?")[0];
          const pathMatches = item.exact
            ? pathname === itemPath
            : pathname === itemPath || pathname.startsWith(`${itemPath}/`);
          const queryMatches = Object.entries(item.query ?? {}).every(
            ([key, value]) => searchParams.get(key) === value
          );
          const queryExcluded = Object.entries(item.excludeQuery ?? {}).some(
            ([key, value]) => searchParams.get(key) === value
          );
          const active = pathMatches && queryMatches && !queryExcluded;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
              className={`relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                active
                  ? "bg-[#F0EFEA] text-[#161618]"
                  : "text-[#5C5C62] hover:bg-[#F6F5F1] hover:text-[#161618]"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#1C4946]"
                  aria-hidden="true"
                />
              )}
              <span className={active ? "text-[#1C4946]" : "text-[#85848A]"}>
                <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Account & Sign out */}
      <div className="border-t border-[#E2E0DA] p-3">
        <div className="mb-2 flex items-center gap-2.5 px-1">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F0EFEA] font-mono text-[11px] font-medium text-[#161618]">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#161618]">
              {user.full_name}
            </p>
            <p className="truncate text-[11px] text-[#85848A]">
              {user.department
                ? user.department
                : user.room_number
                  ? `Room ${user.room_number}`
                  : ROLE_LABELS[user.role]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-[#5C5C62] transition-colors hover:bg-[#F0EFEA] hover:text-[#161618] disabled:opacity-50"
        >
          <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F6F5F1] text-[#161618]">
      {/* Slim 220px desktop rail */}
      <aside className="hidden w-[220px] shrink-0 lg:block lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            className="fixed inset-0 bg-[#161618]/40"
            aria-label="Close menu backdrop"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[220px] max-w-[82vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[#E2E0DA] bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#E2E0DA] text-[#161618] hover:bg-[#F0EFEA] lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold tracking-tight text-[#161618] sm:text-lg">
                  {pageTitle ?? ROLE_LABELS[user.role]}
                </h1>
                {pageSubtitle ? (
                  <p className="truncate text-xs text-[#5C5C62]">
                    {pageSubtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {headerActions}
              <span
                className={`hidden rounded-md border px-2 py-0.5 text-[11px] font-medium sm:inline-flex ${ROLE_BADGE_STYLES[user.role]}`}
              >
                {ROLE_LABELS[user.role]}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {children}
        </main>

        <footer className="border-t border-[#E2E0DA] bg-[#F6F5F1]">
          <div className="mx-auto flex max-w-6xl items-start gap-2 px-4 py-3 text-[11px] leading-4 text-[#85848A] sm:items-center sm:px-6">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6E26] sm:mt-0" />
            <p>{EMERGENCY_DISCLAIMER}</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
