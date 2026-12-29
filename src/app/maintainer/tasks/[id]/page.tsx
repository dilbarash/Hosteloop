import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { TaskDetail } from "@/components/maintainer/TaskDetail";

export default function MaintainerTaskPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <MaintainerPage title="Task Details" render={async (user) => <TaskDetail userId={user.id} id={(await params).id} />} />
  );
}
