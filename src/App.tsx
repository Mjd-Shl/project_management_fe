import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from "react-router-dom";

import AppLayout from "./layout/AppLayout";
import ProjectLayout from "./layout/ProjectLayout";
import PlaceholderPage from "./pages/PlaceholderPage";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import { restoreSession, useSession } from "./services/authSession";
import ProjectsPage from "./pages/ProjectsPage";
import ExpensesPage from "./pages/project/ExpensesPage";
import TaskPanelPage from "./pages/project/TaskPanelPage";
import BoardPage from "./pages/project/BoardPage";
import CalendarPage from "./pages/project/CalendarPage";
import TaskTablePage from "./pages/project/TaskTablePage";
import { Toast } from "./components/ui/Toast";
import { TooltipProvider } from "./components/ui/Tooltip";

// Dead-code eliminated in production builds: the showcase and its chunk
// never ship. `import.meta.env.DEV` is statically replaced by Vite.
const ComponentShowcase = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/ComponentShowcase"))
  : null;

function ProtectedRoutes() {
  const session = useSession();
  const location = useLocation();
  useEffect(() => { void restoreSession(); }, []);
  if (session.status === "loading") return <p role="status">Restoring your session...</p>;
  if (session.status === "error") return <div role="alert"><p>Could not restore your session.</p><button onClick={() => void restoreSession()}>Retry</button></div>;
  if (session.status !== "authenticated") return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`} replace />;
  return <Outlet />;
}
function ResetPasswordRoute() {
  const location = useLocation();
  return <ResetPasswordPage key={location.search} />;
}
function App() {
  return (
    <TooltipProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordRoute />} />
          <Route path="/invite/:token" element={<PlaceholderPage title="Invitation" />} />
          <Route element={<ProtectedRoutes />}>
          <Route element={<AppLayout />}>
          <Route path="/" element={<ProjectsPage />} />
          <Route path="/w/:workspaceId/projects" element={<ProjectsPage />} />
          <Route path="/profile" element={<PlaceholderPage title="Profile" />} />
          <Route path="/onboarding" element={<PlaceholderPage title="Onboarding" />} />
          <Route path="/w/:workspaceId" element={<PlaceholderPage title="Dashboard" />} />
          <Route path="/w/:workspaceId/my-tasks" element={<PlaceholderPage title="My Tasks" />} />
          <Route path="/w/:workspaceId/members" element={<PlaceholderPage title="Members" />} />
          <Route path="/w/:workspaceId/settings" element={<PlaceholderPage title="Workspace settings" />} />
          <Route element={<ProjectLayout />}>
          <Route path="/projects/:projectId" element={<BoardPage />}>
            <Route path="board" element={null} />
            <Route path="tasks/:reference" element={<TaskPanelPage />} />
          </Route>
          <Route path="/projects/:projectId/calendar" element={<CalendarPage />} />
          <Route path="/projects/:projectId/expenses" element={<ExpensesPage />} />
          <Route path="/projects/:projectId/tasks" element={<TaskTablePage />} />

          <Route path="/projects/:projectId/list" element={<Navigate to="../tasks" relative="path" replace />} />
          <Route path="/projects/:projectId/settings" element={<PlaceholderPage title="Project settings" />} />
          </Route>
          </Route>
          </Route>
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

        <Toast />
      </BrowserRouter>
    </TooltipProvider>
  );
}

export default App;
