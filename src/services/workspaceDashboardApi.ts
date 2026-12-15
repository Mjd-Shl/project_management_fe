import { ApiError } from "../apis/client";
import { api } from "../apis";
import type { components } from "../apis/schema";
import { loadBoardColumns, loadBoardTasks } from "./boardApi";
import { listExpenses } from "./expensesApi";
import { loadTaskActivity } from "./taskDiscussionApi";
import type { BoardColumn, BoardTask } from "../types/board";
import { taskStatus } from "./taskTable";

type Project = components["schemas"]["Project"];

export type WorkspaceDashboardTask = {
  task: BoardTask;
  project: Project;
  column: BoardColumn;
};

export type WorkspaceBudgetSummary = {
  project: Project;
  budget: components["schemas"]["Budget"];
  approved: number;
  pendingCount: number;
};

export async function loadWorkspaceDashboardTasks(
  projects: Project[],
  signal?: AbortSignal,
): Promise<WorkspaceDashboardTask[]> {
  const activeProjects = projects.filter((project) => !project.archived);
  const byProject = await Promise.all(
    activeProjects.map(async (project) => {
      const [columns, tasks] = await Promise.all([
        loadBoardColumns(project.id, signal),
        loadBoardTasks(project.id, project.key, undefined, signal),
      ]);
      const columnsById = new Map(columns.map((column) => [column.id, column]));
      return tasks.map((task) => {
        const column = columnsById.get(task.columnId);
        if (!column)
          throw new Error(`The status for task ${task.reference} is unavailable.`);
        return { task, project, column };
      });
    }),
  );
  return byProject.flat();
}

export async function loadWorkspaceBudgetSummaries(
  projects: Project[],
  signal?: AbortSignal,
): Promise<WorkspaceBudgetSummary[]> {
  const budgets = await Promise.all(
    projects.map(async (project) => {
      try {
        const result = await api.request(
          "/api/v1/projects/{projectId}/budget",
          "get",
          { params: { projectId: project.id }, signal },
        );
        return { project, budget: result.data };
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return null;
        throw error;
      }
    }),
  );
  const configuredBudgets = budgets.filter(
    (item): item is NonNullable<typeof item> => item !== null,
  );
  return Promise.all(
    configuredBudgets.map(async ({ project, budget }) => {
      if (
        !Number.isSafeInteger(budget.amount) ||
        budget.amount < 0 ||
        !/^[A-Z]{3}$/.test(budget.currency)
      )
        throw new Error(`The budget for ${project.name} is invalid.`);
      const expenses = await listExpenses(project.id, {}, signal);
      return {
        project,
        budget,
        approved: expenses.summary.approved,
        pendingCount: expenses.rows.filter(
          (expense) => expense.status === "PENDING",
        ).length,
      };
    }),
  );
}

export async function loadTaskCompletionDates(
  tasks: WorkspaceDashboardTask[],
  signal?: AbortSignal,
): Promise<Record<string, string | null>> {
  const completedTasks = tasks.filter(
    (item) => taskStatus(item.column).variant === "done",
  );
  const dates = await Promise.all(
    completedTasks.map(async ({ task, column }) => {
      const activity = await loadTaskActivity(task.id, signal);
      const matching = activity
        .filter((item) => item.message === `Moved the task to ${column.name}.`)
        .map((item) => item.createdAt)
        .filter((value) => Number.isFinite(Date.parse(value)))
        .sort((a, b) => Date.parse(b) - Date.parse(a));
      return [task.id, matching[0] ?? null] as const;
    }),
  );
  return Object.fromEntries(dates);
}
