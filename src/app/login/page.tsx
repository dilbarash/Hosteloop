import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME_PATHS } from "@/lib/constants";
import { LoginForm } from "./LoginForm";

const showDemoAccounts = process.env.NEXT_PUBLIC_DISABLE_DEMO_LOGIN !== "true";

async function LoginRedirectGate() {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (user) {
    redirect(ROLE_HOME_PATHS[user.role]);
  }

  return <LoginForm showDemoAccounts={showDemoAccounts} />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginForm showDemoAccounts={showDemoAccounts} />}>
      <LoginRedirectGate />
    </Suspense>
  );
}
