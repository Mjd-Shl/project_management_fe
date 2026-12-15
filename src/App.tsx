import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import WorkspaceSearch from "./components/WorkspaceSearch";
import MyTasksPage from "./pages/MyTasksPage";
import WorkspaceGate, { WorkspaceDashboard } from "./pages/workspace/WorkspaceGate";
import CreateWorkspacePage from "./pages/workspace/CreateWorkspacePage";
import WorkspaceSettingsPage from "./pages/workspace/WorkspaceSettingsPage";
import { WorkspacesProvider } from "./components/WorkspacesProvider";
import ExpensesPage from "./pages/project/ExpensesPage";
import ProjectsPage from "./pages/ProjectsPage";
import TaskPanelPage from "./pages/project/TaskPanelPage";
import BoardPage from "./pages/project/BoardPage";
import CalendarPage from "./pages/project/CalendarPage";
import TaskTablePage from "./pages/project/TaskTablePage";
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
        <WorkspacesProvider>
          <WorkspaceSearch />
          <MyTasksProvider>
            <Routes>
              <Route path="/" element={<WorkspaceGate />} />
              <Route path="/welcome" element={<CreateWorkspacePage />} />
              <Route path="/w/:workspaceId" element={<WorkspaceDashboard />} />
              <Route
                path="/w/:workspaceId/projects"
                element={<ProjectsPage />}
              />
              <Route
                path="/w/:workspaceId/settings"
                element={<WorkspaceSettingsPage />}
              />
              <Route
                path="/w/:workspaceId/my-tasks"
                element={<MyTasksPage />}
              />
              <Route path="/projects/:projectId" element={<BoardPage />}>
                <Route path="board" element={null} />
                <Route path="tasks/:reference" element={<TaskPanelPage />} />
              </Route>
              <Route
                path="/projects/:projectId/calendar"
                element={<CalendarPage />}
              />
              <Route
                path="/projects/:projectId/expenses"
                element={<ExpensesPage />}
              />
              <Route
                path="/projects/:projectId/tasks"
                element={<TaskTablePage />}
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
        </WorkspacesProvider>

        <Toast />
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
