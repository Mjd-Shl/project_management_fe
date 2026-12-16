import type { MyTask } from "../../services/tasks/myTasks";

export type TaskRowProps = {
  item: MyTask;
  pending: boolean;
  onComplete: () => void;
};

export type TaskGroupProps = {
  title: string;
  items: MyTask[];
  pendingTaskIds: Set<string>;
  onComplete: (taskId: string) => void;
};
