import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { ROLE_HOME_PATHS } from "@/lib/constants";

async function HomeRedirect(): Promise<React.ReactNode> {
  let user = null;
  try {
    user = await getSessionUser();
  } catch {
    user = null;
  }

  if (user) {
    redirect(ROLE_HOME_PATHS[user.role]);
  }

  redirect("/login");
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Redirecting to HostelLoop...
        </div>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
