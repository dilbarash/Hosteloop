import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { TaskHistory } from "@/components/maintainer/TaskHistory";

export default function MaintainerHistoryPage() {
  return <MaintainerPage title="Task History" render={(user) => <TaskHistory userId={user.id} />} />;
}
