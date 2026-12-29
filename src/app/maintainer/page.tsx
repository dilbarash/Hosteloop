import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { Dashboard } from "@/components/maintainer/Dashboard";

export default function MaintainerDashboardPage() {
  return <MaintainerPage title="Dashboard" render={(user) => <Dashboard user={user} />} />;
}
