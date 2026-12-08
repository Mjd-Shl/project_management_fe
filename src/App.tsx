import { lazy, Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import ProjectsPage from "./pages/ProjectsPage";
import DashboardPage from "./pages/DashboardPage";
import MyTasksPage from "./pages/MyTasksPage";
import MembersPage from "./pages/MembersPage";
import WorkspaceSettingsPage from "./pages/WorkspaceSettingsPage";
import ProfilePage from "./pages/ProfilePage";
import OnboardingPage from "./pages/OnboardingPage";
import BoardPage from "./pages/project/BoardPage";
import ListPage from "./pages/project/ListPage";
import CalendarPage from "./pages/project/CalendarPage";
import ExpensesPage from "./pages/project/ExpensesPage";
import TaskPanelPage from "./pages/project/TaskPanelPage";
import AppLayout from "./layout/AppLayout";
import ProjectLayout from "./layout/ProjectLayout";
import LoginPage from "./pages/auth/LoginPage";
import SignupPage from "./pages/auth/SignupPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import InvitePage from "./pages/auth/InvitePage";
import { Button } from "./components/ui/Button";
import { Toast } from "./components/ui/Toast";
import { TooltipProvider } from "./components/ui/Tooltip";
import { restoreSession, useSession } from "./services/authSession";

const ComponentShowcase = import.meta.env.DEV
  ? lazy(() => import("./pages/dev/ComponentShowcase"))
  : null;

function App() {
  const location = useLocation();
  const session = useSession();

  useEffect(() => {
    void restoreSession();
  }, []);

  const protectedLayout =
    session.status === "loading" ? (
      <div className="grid h-dvh place-items-center bg-canvas" role="status">
        Restoring your session…
      </div>
    ) : session.status === "error" ? (
      <div className="grid h-dvh place-content-center gap-4 text-center">
        <p>
          Could not restore your session. Check your connection and try again.
        </p>
        <Button onClick={() => void restoreSession()}>Retry</Button>
      </div>
    ) : session.status !== "authenticated" ? (
      <Navigate
        to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`}
        replace
      />
    ) : (
      <Outlet />
    );

  return (
    <TooltipProvider>
      <Routes>
        <Route path="/auth-preview" element={<LoginPage preview />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route
          path="/reset-password"
          element={<ResetPasswordPage key={location.search} />}
        />
        <Route path="/invite/:token" element={<InvitePage />} />
        <Route element={protectedLayout}>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route element={<AppLayout />}>
            <Route
              path="/"
              element={<Navigate to="/w/atlas-studio" replace />}
            />
            <Route path="/w/:workspaceId" element={<DashboardPage />} />
            <Route path="/w/:workspaceId/projects" element={<ProjectsPage />} />
            <Route path="/w/:workspaceId/my-tasks" element={<MyTasksPage />} />
            <Route path="/w/:workspaceId/members" element={<MembersPage />} />
            <Route
              path="/w/:workspaceId/settings"
              element={<WorkspaceSettingsPage />}
            />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/projects/:projectId" element={<ProjectLayout />}>
              <Route index element={<Navigate to="board" replace />} />
              <Route path="board" element={<BoardPage embedded />} />
              <Route path="list" element={<ListPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="expenses" element={<ExpensesPage embedded />} />
              <Route
                path="tasks/:reference"
                element={<TaskPanelPage key={location.pathname} />}
              />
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
    </TooltipProvider>
  );
}

export default App;
