"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import {
  APP_NAME,
  DEMO_ACCOUNTS,
  EMERGENCY_DISCLAIMER,
  HOSTEL_BLOCKS,
  ROLE_LABELS,
} from "@/lib/constants";
import { BrandLogo } from "@/components/shared/BrandLogo";

type AuthTab = "SIGN_IN" | "SIGN_UP";

interface LoginFormProps {
  showDemoAccounts?: boolean;
}

const WORKFLOW_HIGHLIGHTS = [
  {
    code: "01",
    title: "Duplicate-aware intake",
    detail: "Open floor issues surface before filing so residents add +1 affected instead of noise.",
  },
  {
    code: "02",
    title: "Role-scoped dispatch",
    detail: "Wardens triage with deadlines; maintainers work anonymised tickets without close rights.",
  },
  {
    code: "03",
    title: "Verified closure",
    detail: "Tickets close only after the reporting student verifies the repair or reopens with a reason.",
  },
] as const;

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

  // Next.js keeps this page's state after sign-in and shows it again on sign-out.
  // Reset it when hidden so the buttons work again and no password stays filled in.
  useEffect(() => {
    return () => {
      setBusyAction(null);
      setSignInPassword("");
      setRegPassword("");
      setShowSignInPassword(false);
      setShowSignUpPassword(false);
    };
  }, []);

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

  const inputClass =
    "mt-1.5 h-10 w-full rounded-md border border-[#E2E0DA] bg-white px-3 text-sm font-normal text-[#161618] placeholder:text-[#85848A] outline-none transition-colors focus:border-[#1C4946] focus:ring-2 focus:ring-[#1C4946]/15";

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F5F1] text-[#161618] lg:flex-row">
      {/* Editorial Brand Rail (Desktop Left / Mobile Top) */}
      <aside className="flex flex-col justify-between border-b border-[#253634] bg-[#142322] px-5 py-6 text-[#F6F5F1] sm:px-8 lg:w-[42%] lg:max-w-[500px] lg:border-r lg:border-b-0 lg:px-12 lg:py-12">
        <div>
          <div className="flex items-center gap-2.5">
            <BrandLogo className="h-7 w-auto sm:h-8" />
            <span className="text-sm font-semibold tracking-tight text-white">
              {APP_NAME}
            </span>
          </div>

          <h1 className="mt-6 text-2xl font-semibold tracking-tight leading-snug text-white lg:mt-16 lg:text-[2rem] lg:leading-[1.15]">
            Maintenance tracking with clear ownership.
          </h1>
          <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-[#B7C2C0]">
            A structured ledger for hostel residents, wardens, and repair staff.
          </p>

          <ol className="mt-8 hidden divide-y divide-white/10 border-y border-white/10 lg:block">
            {WORKFLOW_HIGHLIGHTS.map((item) => (
              <li key={item.code} className="grid grid-cols-[2rem_1fr] gap-2 py-4">
                <span className="font-mono text-xs text-[#7FA6A2]">
                  {item.code}
                </span>
                <div>
                  <p className="text-sm font-medium text-white">{item.title}</p>
                  <p className="mt-1 text-xs leading-5 text-[#A3B1AE]">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-6 hidden text-[11px] leading-4 text-[#8D9D9A] lg:block">
          {EMERGENCY_DISCLAIMER}
        </p>
      </aside>

      {/* Right Auth Column */}
      <main className="flex flex-1 flex-col justify-center px-4 py-7 sm:px-8 lg:px-14 lg:py-12">
        <div className="mx-auto w-full max-w-[440px]">
          <div className="rounded-lg border border-[#E2E0DA] bg-white p-5 sm:p-7">
            {/* Segmented Tab Switcher */}
            <div
              role="tablist"
              aria-label="Authentication options"
              className="flex border-b border-[#E2E0DA]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "SIGN_IN"}
                onClick={() => switchTab("SIGN_IN")}
                className={`relative -mb-px px-1 pb-2.5 mr-6 text-sm font-medium transition-colors ${
                  tab === "SIGN_IN"
                    ? "text-[#161618] border-b-2 border-[#1C4946]"
                    : "text-[#85848A] hover:text-[#161618] border-b-2 border-transparent"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "SIGN_UP"}
                onClick={() => switchTab("SIGN_UP")}
                className={`relative -mb-px px-1 pb-2.5 text-sm font-medium transition-colors ${
                  tab === "SIGN_UP"
                    ? "text-[#161618] border-b-2 border-[#1C4946]"
                    : "text-[#85848A] hover:text-[#161618] border-b-2 border-transparent"
                }`}
              >
                Create account
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-md border border-[#E3CCCC] border-l-2 border-l-[#8F3A3A] bg-[#F7EDED] px-3 py-2.5 text-xs text-[#722C2C]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Sign In Tab */}
            {tab === "SIGN_IN" && (
              <form onSubmit={handlePasswordSignIn} className="mt-5 space-y-4">
                <label className="block text-xs font-medium text-[#161618]">
                  Email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    placeholder="you@example.edu"
                    className={inputClass}
                  />
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Password
                  <div className="relative">
                    <input
                      type={showSignInPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={signInPassword}
                      onChange={(e) => setSignInPassword(e.target.value)}
                      placeholder="Enter password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignInPassword((v) => !v)}
                      aria-label={
                        showSignInPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-[calc(50%+3px)] -translate-y-1/2 rounded p-1 text-[#85848A] hover:bg-[#F0EFEA] hover:text-[#161618]"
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
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#1C4946] px-4 text-sm font-medium text-white transition-colors hover:bg-[#153835] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === "signin" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing in…
                    </>
                  ) : (
                    "Sign in"
                  )}
                </button>
              </form>
            )}

            {/* Create Account Tab (Hosteller-only) */}
            {tab === "SIGN_UP" && (
              <form onSubmit={handleRegister} className="mt-5 space-y-3.5">
                <p className="rounded-md border border-[#E2E0DA] bg-[#F6F5F1] px-3 py-2 text-[11px] leading-4 text-[#5C5C62]">
                  Self-signup creates a <strong className="text-[#161618]">Hosteller</strong> account only. Staff roles are provisioned directly.
                </p>

                <label className="block text-xs font-medium text-[#161618]">
                  Full name
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    autoComplete="name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Ananya Verma"
                    className={inputClass}
                  />
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Email
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="student@example.edu"
                    className={inputClass}
                  />
                </label>

                <label className="block text-xs font-medium text-[#161618]">
                  Password <span className="font-normal text-[#85848A]">(min 8 chars)</span>
                  <div className="relative">
                    <input
                      type={showSignUpPassword ? "text" : "password"}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowSignUpPassword((v) => !v)}
                      aria-label={
                        showSignUpPassword ? "Hide password" : "Show password"
                      }
                      className="absolute right-2 top-[calc(50%+3px)] -translate-y-1/2 rounded p-1 text-[#85848A] hover:bg-[#F0EFEA] hover:text-[#161618]"
                    >
                      {showSignUpPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </label>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="block text-xs font-medium text-[#161618]">
                    Block
                    <select
                      value={regBlock}
                      onChange={(e) => setRegBlock(e.target.value)}
                      className={inputClass}
                    >
                      {HOSTEL_BLOCKS.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block text-xs font-medium text-[#161618]">
                    Floor
                    <input
                      type="number"
                      required
                      min={0}
                      max={20}
                      value={regFloor}
                      onChange={(e) => setRegFloor(e.target.value)}
                      className={`${inputClass} font-mono`}
                    />
                  </label>

                  <label className="block text-xs font-medium text-[#161618]">
                    Room
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={regRoom}
                      onChange={(e) => setRegRoom(e.target.value)}
                      placeholder="A-204"
                      className={`${inputClass} font-mono`}
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#1C4946] px-4 text-sm font-medium text-white transition-colors hover:bg-[#153835] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busyAction === "signup" ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating…
                    </>
                  ) : (
                    "Create student account"
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Understated Demo Switcher Pills */}
          {showDemoAccounts && (
            <div className="mt-5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#85848A]">
                  Demo accounts
                </p>
                <p className="text-[11px] text-[#85848A]">One-click sign in</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_ACCOUNTS.map((account) => {
                  const isLoading = busyAction === `demo:${account.email}`;
                  return (
                    <button
                      key={account.email}
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDemoLogin(account.email)}
                      title={`${account.fullName} — ${account.subtitle} (${account.email})`}
                      className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E0DA] bg-white px-2.5 py-1.5 text-xs text-[#161618] transition-colors hover:border-[#1C4946] hover:bg-[#F0EFEA] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoading && (
                        <Loader2 className="h-3 w-3 animate-spin text-[#1C4946]" />
                      )}
                      <span className="font-medium">{account.fullName.split(" ")[0]}</span>
                      <span className="font-mono text-[10px] text-[#85848A]">
                        {ROLE_LABELS[account.role]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Mobile disclaimer */}
          <p className="mt-6 flex items-start gap-2 text-[11px] leading-4 text-[#85848A] lg:hidden">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9A6E26]" />
            <span>{EMERGENCY_DISCLAIMER}</span>
          </p>
        </div>
      </main>
    </div>
  );
}
