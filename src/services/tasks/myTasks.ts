import { boardToday } from "../../apis/board/boardApi";
import { validBoardDate } from "../../schemas/tasks/taskSchema";
import type { BoardColumn, BoardTask } from "../../types/board";
import type { MyTask, MyTaskGroups } from "../../types/myTasks";
import { taskStatus } from "./taskTable";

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
