import type { components } from "../apis/prototype-schema";
import type { TaskPriority } from "../components/ui/Badge";

export type BoardColumn = components["schemas"]["Column"];
export type BoardTask = components["schemas"]["Task"] & {
  reference: string;
  priority: TaskPriority;
  labels: string[];
  assigneeIds: string[];
  checklist: { id: string; text: string; done: boolean }[];
};
export type BoardData = {
  project: components["schemas"]["Project"];
  projects: components["schemas"]["Project"][];
  workspace: components["schemas"]["Workspace"];
  columns: BoardColumn[];
  tasks: BoardTask[];
  canEdit: boolean;
};
