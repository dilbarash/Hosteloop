import { AppShell } from "@/components/shared/AppShell";
import { WardenNav } from "@/components/warden/WardenNav";
import { requirePageUser } from "@/lib/auth";

interface WardenPageShellProps {
  pageTitle: string;
  pageSubtitle: string;
  children: React.ReactNode;
}

export async function WardenPageShell({
  pageTitle,
  pageSubtitle,
  children,
}: WardenPageShellProps) {
  const user = await requirePageUser(["WARDEN"]);

  return (
    <AppShell
      user={user}
      pageTitle={pageTitle}
      pageSubtitle={pageSubtitle}
    >
      <WardenNav />
      {children}
    </AppShell>
  );
}
