"use client";

import { useEffect, useState } from "react";
import { SIGNED_OUT_EVENT } from "./api";
import { lightButton } from "./ui";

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
