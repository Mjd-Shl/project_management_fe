import type { ReactNode } from "react";

export type Request = {
  controller: AbortController;
  promise: Promise<void>;
};

export type MyTasksProviderProps = { children: ReactNode };

export type TaskChangeEventDetail = { workspaceId?: string };
