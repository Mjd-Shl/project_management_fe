

export type BoardDragOverlay = {
  id: string;
  kind: "task" | "column";
  projectId: string;
  width: number;
  height: number;
};

export type ColumnDragTarget = {
  id: string;
  projectId: string;
};
