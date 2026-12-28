import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME_PATHS } from "@/lib/constants";
import { LoginForm } from "./LoginForm";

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

  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginRedirectGate />
    </Suspense>
  );
}
