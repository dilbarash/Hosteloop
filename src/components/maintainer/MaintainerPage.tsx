import { Suspense } from "react";
import { AppShell } from "@/components/shared/AppShell";
import { requirePageUser } from "@/lib/auth";
import type { PublicUser } from "@/types/hostelloop";
import { AlertCentre } from "./AlertCentre";
import { Frame } from "./Frame";
import { MotionStyles } from "./MotionStyles";
import { BottomNav, SignedOutNotice, TopNav } from "./MaintainerNav";
import { teamName } from "./tasks";

interface MaintainerPageProps {
  title: string;
  render: (user: PublicUser) => React.ReactNode | Promise<React.ReactNode>;
}

async function Content({ title, render }: MaintainerPageProps) {
  // Other roles are redirected to their own portal.
  const user = await requirePageUser(["MAINTAINER"]);
  return (
    // The key stops one account's screens being reused for another.
    <Frame key={user.id} userId={user.id}>
      <MotionStyles />
      <AppShell
        user={user}
        pageTitle={title}
        pageSubtitle={`${user.full_name}, ${teamName(user)}`}
        headerActions={<AlertCentre userId={user.id} />}
      >
        <TopNav />
        <SignedOutNotice />
        {await render(user)}
      </AppShell>
      <BottomNav />
    </Frame>
  );
}

/** Role check, layout and loading state shared by every Maintainer page. */
export function MaintainerPage(props: MaintainerPageProps) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F1F4F8] text-sm text-[#5B6B82]">
          Loading {props.title}…
        </div>
      }
    >
      <Content {...props} />
    </Suspense>
  );
}
