import { db } from "./db";
import { createDesignWorkspace } from "./designData";

// Materialize an existing design fixture into the single MSW board store on
// first access. This keeps the auth branch's other sample projects navigable.
export function seedDesignBoard(projectId: string) {
  const design = createDesignWorkspace();
  const source = design.projects.find((project) => project.id === projectId);
  if (!source) return undefined;
  const members = design.members
    .filter((member) => source.memberIds.includes(member.id))
    .map((member) => ({ id: member.id, name: member.name, avatarUrl: null }));
  const project = {
    id: source.id,
    name: source.name,
    key: source.key,
    color: source.color,
    description: source.description,
    members,
    archived: source.archived,
  };
  if (
    source.budget &&
    !db.budgets.some((budget) => budget.projectId === source.id)
  ) {
    db.budgets.push({
      id: `${source.id}-budget`,
      projectId: source.id,
      amount: Math.round(source.budget.amount * 100),
      currency: source.budget.currency,
    });
  }
  db.projects.push(project);
  db.members = [
    ...db.members,
    ...members.filter(
      (member) => !db.members.some((existing) => existing.id === member.id),
    ),
  ];
  db.columns.push(
    ...design.columns
      .filter((column) => !column.projectId || column.projectId === projectId)
      .map((column, position) => ({
        id: `${projectId}-${column.id}`,
        name: column.name,
        projectId,
        position,
        isDone: column.id === "done",
      })),
  );
  db.tasks.push(
    ...design.tasks
      .filter((task) => task.projectId === projectId)
      .map((task) => ({
        id: task.id,
        projectId,
        columnId: `${projectId}-${task.columnId}`,
        title: task.title,
        description: task.description,
        dueDate: task.dueDate || null,
        assigneeId: task.assigneeIds[0] ?? null,
        reference: task.reference,
        priority: task.priority,
        labels: [...task.labels],
        assigneeIds: [...task.assigneeIds],
        checklist: structuredClone(task.checklist),
      })),
  );
  return project;
}
