import { MaintainerPage } from "@/components/maintainer/MaintainerPage";
import { TaskUpdate } from "@/components/maintainer/TaskUpdate";

export default function MaintainerTaskUpdatePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <MaintainerPage title="Update Task" render={async (user) => <TaskUpdate userId={user.id} id={(await params).id} />} />
  );
}
