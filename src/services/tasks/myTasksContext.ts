import { createContext } from "react";
import type { MyTasksContextValue, MyTasksState } from "../../types/myTasks";

export const initialMyTasksState: MyTasksState = {
  data: null,
  loading: true,
  error: "",
  pendingTaskIds: new Set(),
};

const emptyContext: MyTasksContextValue = {
  states: {},
  load: async () => {},
  completeTask: async () => {
    throw new Error("My Tasks is not available outside its provider.");
  },
};

export const MyTasksContext = createContext<MyTasksContextValue>(emptyContext);
