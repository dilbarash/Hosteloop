import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { TaskBoard } from "@/components/maintainer/TaskBoard";

export default function MaintainerTasksPage() {
  return <MaintainerPage title="My Tasks" render={(user) => <TaskBoard userId={user.id} />} />;
}
