import { TASK_PRIORITIES } from "../../types/tasks";

export const priorityOptions = TASK_PRIORITIES.map((value) => ({
  value,
  label: value.charAt(0) + value.slice(1).toLowerCase(),
}));
