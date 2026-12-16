import { api } from "../apis";
import type { components } from "../apis/schema";
import type { BoardColumn, BoardTask } from "../types/board";
import {
  boardToday,
  loadBoardColumns,
  loadBoardTasks,
  loadWorkspaceProjects,
  validBoardDate,
} from "./boardApi";
import { taskStatus, type TaskTableQuery } from "./taskTable";

type Project = components["schemas"]["Project"];

export type MyTasksProjectData = {
  projects: Project[];
  canEdit: boolean;
};

export type MyTask = {
  task: BoardTask;
  project: Project;
  doneColumnId: string | null;
  canComplete: boolean;
};

export type MyTasksData = {
  user: components["schemas"]["Member"];
  workspace: components["schemas"]["Workspace"];
  projects: Project[];
  tasks: MyTask[];
};

export type MyTaskGroups = {
  overdue: MyTask[];
  today: MyTask[];
  upcoming: MyTask[];
};

const assignedTasksQuery: TaskTableQuery = {
  assignee: "",
  label: "",
  priority: "",
  due: "",
  q: "",
  sort: "dueDate",
  order: "asc",
};

export function isAssignedTo(task: BoardTask, userId: string) {
  return task.assigneeId === userId || task.assigneeIds.includes(userId);
}

export function taskChangeAffectsMyTasks(
  previous: BoardTask | null,
  next: BoardTask | null,
  userId: string,
) {
  return (
    (previous !== null && isAssignedTo(previous, userId)) ||
    (next !== null && isAssignedTo(next, userId))
  );
}

export function taskMoveAffectsMyTasks(
  task: BoardTask,
  sourceColumn: BoardColumn | undefined,
  destinationColumn: BoardColumn | undefined,
  userId: string,
) {
  if (!isAssignedTo(task, userId)) return false;
  return (
    (taskStatus(sourceColumn).variant === "done") !==
    (taskStatus(destinationColumn).variant === "done")
  );
}

export async function loadMyTasks(
  workspaceId: string,
  signal?: AbortSignal,
  projectData?: MyTasksProjectData,
): Promise<MyTasksData> {
  const [userResult, projectResult, workspaceResult] = await Promise.all([
    api.request("/api/v1/me", "get", { signal }),
    projectData ?? loadWorkspaceProjects(workspaceId, signal),
    api.request("/api/v1/workspaces/{workspaceId}", "get", {
      params: { workspaceId },
      signal,
    }),
  ]);
  const query = { ...assignedTasksQuery, assignee: userResult.data.id };
  const tasksByProject = await Promise.all(
    projectResult.projects
      .filter((project) => !project.archived)
      .map(async (project) => {
        const tasks = (
          await loadBoardTasks(project.id, project.key, query, signal)
        ).filter((task) => isAssignedTo(task, userResult.data.id));
        if (tasks.length === 0) return [];

        const columns = await loadBoardColumns(project.id, signal);
        const doneColumn = columns.find(
          (column) => taskStatus(column).variant === "done",
        );
        return tasks
          .filter(
            (task) =>
              taskStatus(columns.find((column) => column.id === task.columnId))
                .variant !== "done",
          )
          .map((task) => ({
            task,
            project,
            doneColumnId: doneColumn?.id ?? null,
            canComplete:
              projectResult.canEdit && !project.archived && !!doneColumn,
          }));
      }),
  );
  return {
    user: userResult.data,
    workspace: workspaceResult.data,
    projects: projectResult.projects,
    tasks: sortMyTasks(tasksByProject.flat()),
  };
}

function compareMyTasks(a: MyTask, b: MyTask) {
  const aDue = validBoardDate(a.task.dueDate) ? a.task.dueDate : null;
  const bDue = validBoardDate(b.task.dueDate) ? b.task.dueDate : null;
  if (aDue && bDue && aDue !== bDue) return aDue.localeCompare(bDue);
  if (aDue && !bDue) return -1;
  if (!aDue && bDue) return 1;
  return (
    a.project.name.localeCompare(b.project.name) ||
    a.task.reference.localeCompare(b.task.reference, undefined, {
      numeric: true,
    })
  );
}

export function sortMyTasks(tasks: MyTask[]) {
  return [...tasks].sort(compareMyTasks);
}

export function groupMyTasks(
  tasks: MyTask[],
  today = boardToday(),
): MyTaskGroups {
  const groups: MyTaskGroups = { overdue: [], today: [], upcoming: [] };
  for (const task of tasks) {
    const dueDate = task.task.dueDate;
    if (!validBoardDate(dueDate)) {
      groups.upcoming.push(task);
    } else if (dueDate < today) {
      groups.overdue.push(task);
    } else if (dueDate === today) {
      groups.today.push(task);
    } else {
      groups.upcoming.push(task);
    }
  }
  groups.overdue = sortMyTasks(groups.overdue);
  groups.today = sortMyTasks(groups.today);
  groups.upcoming = sortMyTasks(groups.upcoming);
  return groups;
}

export function countOverdueAndToday(tasks: MyTask[], today = boardToday()) {
  return tasks.filter(
    ({ task }) =>
      validBoardDate(task.dueDate) && task.dueDate <= today,
  ).length;
}
