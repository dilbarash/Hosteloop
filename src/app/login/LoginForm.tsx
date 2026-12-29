"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  GraduationCap,
  Loader2,
  LogIn,
  ShieldCheck,
  UserCog,
  UserPlus,
  Wrench,
} from "lucide-react";
import {
  APP_NAME,
  DEMO_ACCOUNTS,
  EMERGENCY_DISCLAIMER,
  HOSTEL_BLOCKS,
  ROLE_LABELS,
} from "@/lib/constants";
import type { UserRole } from "@/types/hostelloop";

type AuthTab = "SIGN_IN" | "SIGN_UP";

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

interface LoginFormProps {
  showDemoAccounts?: boolean;
}

export function LoginForm({ showDemoAccounts = true }: LoginFormProps) {
  const router = useRouter();
  const [tab, setTab] = useState<AuthTab>("SIGN_IN");
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showSignInPassword, setShowSignInPassword] = useState(false);
  const [showSignUpPassword, setShowSignUpPassword] = useState(false);

  // Sign In form state
  const [signInEmail, setSignInEmail] = useState("");
  const [signInPassword, setSignInPassword] = useState("");

  // Sign Up (Hosteller-only) form state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regBlock, setRegBlock] = useState<string>(HOSTEL_BLOCKS[0]);
  const [regFloor, setRegFloor] = useState("1");
  const [regRoom, setRegRoom] = useState("");

  const isBusy = busyAction !== null;

  async function handlePasswordSignIn(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusyAction("signin");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: signInEmail.trim(),
          password: signInPassword,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok || !payload.redirectTo) {
        setError(payload.error ?? "Invalid email or password");
        setBusyAction(null);
        return;
      }

      router.push(payload.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setBusyAction(null);
    }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (regPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setBusyAction("signup");

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          block: regBlock,
          floor: Number(regFloor),
          room: regRoom.trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok || !payload.redirectTo) {
        setError(payload.error ?? "Unable to create your student account.");
        setBusyAction(null);
        return;
      }

      router.push(payload.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while creating account. Please try again.");
      setBusyAction(null);
    }
  }

  async function handleDemoLogin(email: string) {
    setError(null);
    setBusyAction(`demo:${email}`);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, demo: true }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok || !payload.redirectTo) {
        setError(payload.error ?? "Unable to sign in with this demo account.");
        setBusyAction(null);
        return;
      }

      router.push(payload.redirectTo);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setBusyAction(null);
    }
  }

  function switchTab(nextTab: AuthTab) {
    setError(null);
    setTab(nextTab);
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F1F4F8]">
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10">
        <div className="overflow-hidden rounded-3xl border border-[#DCE4F0] bg-white shadow-sm">
          {/* Header Banner */}
          <div className="bg-[#142B50] px-5 py-6 text-white sm:px-10 sm:py-8">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#1D4E89] ring-1 ring-white/20">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div className="min-w-0">
                <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
                <p className="text-xs text-blue-200 sm:text-sm">
                  Hostel Maintenance &amp; Accountability Portal
                </p>
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-xs leading-relaxed text-blue-100 sm:mt-4 sm:text-sm">
              Sign in with your email and password, create a new student
              (Hosteller) account, or use a seeded demo profile below for quick
              testing. Roles are always verified server-side from PostgreSQL.
            </p>
          </div>

          {/* Auth Forms */}
          <div className="px-5 py-6 sm:px-10 sm:py-8">
            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Authentication options"
              className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#F1F4F8] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "SIGN_IN"}
                onClick={() => switchTab("SIGN_IN")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                  tab === "SIGN_IN"
                    ? "bg-white text-[#142B50] shadow-xs"
                    : "text-[#5B6B82] hover:text-[#142B50]"
                }`}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "SIGN_UP"}
                onClick={() => switchTab("SIGN_UP")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                  tab === "SIGN_UP"
                    ? "bg-white text-[#142B50] shadow-xs"
                    : "text-[#5B6B82] hover:text-[#142B50]"
                }`}
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span className="truncate">Create Student Account</span>
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Sign In Tab */}
            {tab === "SIGN_IN" && (
              <form
                onSubmit={handlePasswordSignIn}
                className="mt-5 space-y-4"
              >
                <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                  Email address
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="you@example.edu"
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] px-3.5 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89] focus:ring-2 focus:ring-[#1D4E89]/15"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                  Password
                  <div className="relative mt-1.5">
                    <input
                      type={showSignInPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="h-11 w-full rounded-xl border border-[#C7D5E8] pl-3.5 pr-11 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89] focus:ring-2 focus:ring-[#1D4E89]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPassword((v) => !v)}
                      aria-label={
                        showSignInPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#E8EEF8]"
                    >
                      {showSignInPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#142B50] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1D4E89] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === "signin" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" />
                      Sign In
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Create Student Account Tab (Hosteller-only) */}
            {tab === "SIGN_UP" && (
              <form onSubmit={handleRegister} className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C6D4EC] bg-[#E8EEF8]/60 px-3.5 py-2.5 text-xs text-[#142B50]">
                  <span className="font-medium">
                    Self-signup creates a <strong>Hosteller (student)</strong>{" "}
                    account only. Staff roles are provisioned by hostel admins.
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-[#142B50] px-2.5 py-0.5 text-[10px] font-semibold text-white sm:inline-flex">
                    Hosteller-only
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                    Full name
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={100}
                      autoComplete="name"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g., Ananya Verma"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] px-3.5 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89] focus:ring-2 focus:ring-[#1D4E89]/15"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                    Email address
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="student@example.edu"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] px-3.5 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89] focus:ring-2 focus:ring-[#1D4E89]/15"
                    />
                  </label>
                </div>

                <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                  Password (min 8 characters)
                  <div className="relative mt-1.5">
                    <input
                      type={showSignUpPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="h-11 w-full rounded-xl border border-[#C7D5E8] pl-3.5 pr-11 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89] focus:ring-2 focus:ring-[#1D4E89]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((v) => !v)}
                      aria-label={
                        showSignUpPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#5B6B82] hover:bg-[#E8EEF8]"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                    Block
                    <select
                      value={regBlock}
                      onChange={(e) => setRegBlock(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] bg-white px-3 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89]"
                    >
                      {HOSTEL_BLOCKS.map((b) => (
                        <option key={b} value={b}>
                          Block {b}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                    Floor
                    <input
                      type="number"
                      required
                      min={0}
                      max={20}
                      value={regFloor}
                      onChange={(e) => setRegFloor(e.target.value)}
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] px-3.5 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89]"
                    />
                  </label>

                  <label className="block text-xs font-semibold text-[#24364F] sm:text-sm">
                    Room number
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={regRoom}
                      onChange={(e) => setRegRoom(e.target.value)}
                      placeholder="e.g., A-204"
                      className="mt-1.5 h-11 w-full rounded-xl border border-[#C7D5E8] px-3.5 text-sm font-normal text-[#142B50] outline-none focus:border-[#1D4E89]"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#142B50] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1D4E89] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === "signup" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating account...
                    </>
                  ) : (
                    <>
                      <UserPlus className="h-4 w-4" />
                      Create Student Account
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Existing One-Click Demo Accounts (for testing / judging) */}
            {showDemoAccounts && (
              <div className="mt-8 border-t border-[#DCE4F0] pt-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-[#142B50] sm:text-base">
                      One-Click Demo Accounts
                    </h2>
                    <p className="text-xs text-[#5B6B82] sm:text-sm">
                      For quick testing &amp; judging across all three roles.
                    </p>
                  </div>
                  <span className="rounded-full bg-[#E8EEF8] px-3 py-1 text-[11px] font-medium text-[#1D4E89]">
                    5 Seeded Accounts
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {DEMO_ACCOUNTS.map((account) => {
                    const meta = ROLE_META[account.role];
                    const Icon = meta.icon;
                    const isLoading = busyAction === `demo:${account.email}`;

                    return (
                      <button
                        key={account.email}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDemoLogin(account.email)}
                        className="group flex items-start justify-between gap-3 rounded-2xl border border-[#DCE4F0] bg-white p-3.5 text-left transition-all hover:border-[#1D4E89] hover:bg-[#E8EEF8]/40 focus:outline-none focus:ring-2 focus:ring-[#1D4E89]/30 disabled:cursor-not-allowed disabled:opacity-70 sm:p-4"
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
            )}
          </div>

          {/* Emergency Disclaimer */}
          <div className="border-t border-[#DCE4F0] bg-[#F8FAFC] px-5 py-4 sm:px-10">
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
