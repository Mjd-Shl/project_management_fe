import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import ProjectsPage from "./pages/ProjectsPage";
import MyTasksPage from "./pages/MyTasksPage";
import ExpensesPage from "./pages/project/ExpensesPage";
import BoardPage from "./pages/project/BoardPage";
import CalendarPage from "./pages/project/CalendarPage";
import TaskTablePage, { TaskDetailsPlaceholder } from "./pages/project/TaskTablePage";
import { Toast } from "./components/ui/Toast";
import { TooltipProvider } from "./components/ui/Tooltip";
import { MyTasksProvider } from "./services/MyTasksProvider";

// Dead-code eliminated in production builds: the showcase and its chunk
// never ship. `import.meta.env.DEV` is statically replaced by Vite.
const ComponentShowcase = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/ComponentShowcase"))
  : null;

function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <MyTasksProvider>
          <Routes>
            <Route path="/" element={<ProjectsPage />} />
            <Route path="/my-tasks" element={<MyTasksPage />} />
            <Route path="/projects/:projectId/board" element={<BoardPage />} />
            <Route path="/projects/:projectId/calendar" element={<CalendarPage />} />
            <Route path="/projects/:projectId/expenses" element={<ExpensesPage />} />
            <Route path="/projects/:projectId/tasks" element={<TaskTablePage />} />
            <Route
              path="/projects/:projectId/tasks/:reference"
              element={<TaskDetailsPlaceholder />}
            />

            {ComponentShowcase && (
              <Route
                path="/dev/components"
                element={
                  <Suspense fallback={null}>
                    <ComponentShowcase />
                  </Suspense>
                }
              />
            )}

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </MyTasksProvider>

        <Toast />
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
