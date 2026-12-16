import type { BoardTask } from "../../shared/board";

export type CalendarTaskProps = {
  task: BoardTask;
  onOpen: () => void;
};
