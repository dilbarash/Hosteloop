"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  GraduationCap,
  Loader2,
  ShieldCheck,
  UserCog,
  Wrench,
} from "lucide-react";
import {
  APP_NAME,
  DEMO_ACCOUNTS,
  EMERGENCY_DISCLAIMER,
  ROLE_LABELS,
} from "@/lib/constants";
import type { UserRole } from "@/types/hostelloop";

const ROLE_META: Record<
  UserRole,
  {
    badge: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  HOSTELLER: {
    badge: "bg-[#E8EEF8] text-[#142B50]",
    icon: GraduationCap,
  },
  WARDEN: {
    badge: "bg-amber-100 text-amber-900",
    icon: UserCog,
  },
  MAINTAINER: {
    badge: "bg-emerald-100 text-emerald-900",
    icon: Wrench,
  },
};

export function LoginForm() {
  const router = useRouter();
  const [signingInEmail, setSigningInEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDemoLogin(email: string) {
    setError(null);
    setSigningInEmail(email);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok || !payload.redirectTo) {
        setError(payload.error ?? "Unable to sign in with this demo account.");
        setSigningInEmail(null);
        return;
      }

      router.push(payload.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setSigningInEmail(null);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F4F8]">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <div className="overflow-hidden rounded-3xl border border-[#DCE4F0] bg-white shadow-sm">
          {/* Header Banner */}
          <div className="bg-[#142B50] px-6 py-8 text-white sm:px-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1D4E89] ring-1 ring-white/20">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
                <p className="text-sm text-blue-200">
                  Hostel Maintenance &amp; Accountability Portal
                </p>
              </div>
            </div>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-blue-100">
              Sign in with a fictional demo account to explore role-scoped
              workflows for Hostellers, Wardens, and Maintainers. Your role is
              always verified server-side from PostgreSQL.
            </p>
          </div>

          {/* Demo accounts list */}
          <div className="px-6 py-8 sm:px-10">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-[#142B50]">
                  One-Click Demo Accounts
                </h2>
                <p className="text-sm text-[#5B6B82]">
                  Select any seeded profile below to start a session.
                </p>
              </div>
              <span className="rounded-full bg-[#E8EEF8] px-3 py-1 text-xs font-medium text-[#1D4E89]">
                5 Seeded Accounts
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const meta = ROLE_META[account.role];
                const Icon = meta.icon;
                const isLoading = signingInEmail === account.email;
                const isDisabled = signingInEmail !== null;

                return (
                  <button
                    key={account.email}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleDemoLogin(account.email)}
                    className="group flex items-start justify-between gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-4 text-left transition-all hover:border-[#1D4E89] hover:bg-[#E8EEF8]/40 focus:outline-none focus:ring-2 focus:ring-[#1D4E89]/30 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E8EEF8] text-[#1D4E89]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-[#142B50]">
                            {account.fullName}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                          >
                            {ROLE_LABELS[account.role]}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#5B6B82]">
                          {account.subtitle}
                        </p>
                        <p className="mt-1 truncate font-mono text-[11px] text-[#6D7E96]">
                          {account.email}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 shrink-0 text-[#1D4E89]">
                      {isLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Emergency Disclaimer */}
          <div className="border-t border-[#DCE4F0] bg-[#F8FAFC] px-6 py-4 sm:px-10">
            <div className="flex items-start gap-2.5 text-xs text-[#5B6B82]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <p>{EMERGENCY_DISCLAIMER}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
