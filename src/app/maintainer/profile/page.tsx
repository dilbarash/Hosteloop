import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { Profile } from "@/components/maintainer/Profile";

export default function MaintainerProfilePage() {
  return <MaintainerPage title="Profile & Settings" render={(user) => <Profile user={user} />} />;
}
