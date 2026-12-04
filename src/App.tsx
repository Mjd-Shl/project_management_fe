import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import ProjectsPage from './pages/ProjectsPage'
import LoginPage from './pages/auth/LoginPage'
import SignupPage from './pages/auth/SignupPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'
import InvitePage from './pages/auth/InvitePage'
import { Button } from './components/ui/Button'
import { EmptyState } from './components/ui/EmptyState'
import { Toast } from './components/ui/Toast'
import { TooltipProvider } from './components/ui/Tooltip'
import { restoreSession, useSession } from './services/authSession'

const ComponentShowcase = import.meta.env.DEV ? lazy(() => import('./pages/dev/ComponentShowcase')) : null

function App() {
  const location = useLocation()
  const session = useSession()

  useEffect(() => { void restoreSession() }, [])

  const protectedLayout = session.status === 'loading' ? <div className="grid h-dvh place-items-center bg-canvas" role="status">Restoring your session…</div>
    : session.status === 'error' ? <div className="grid h-dvh place-content-center gap-4 text-center"><p>Could not restore your session. Check your connection and try again.</p><Button onClick={() => void restoreSession()}>Retry</Button></div>
    : session.status !== 'authenticated' ? <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search + location.hash)}`} replace />
    : <Outlet />

  return (
    <TooltipProvider>
      <Routes>
        <Route path="/auth-preview" element={<LoginPage preview />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage key={location.search} />} />
        <Route path="/invite/:token" element={<InvitePage />} />
        <Route element={protectedLayout}>
          <Route path="/" element={<Navigate to="/w/atlas-studio/projects" replace />} />
          <Route path="/w/:workspaceId/projects" element={<ProjectsPage />} />
          {['/w/:workspaceId', '/w/:workspaceId/my-tasks', '/w/:workspaceId/members', '/w/:workspaceId/settings', '/profile', '/projects/:projectId/board', '/projects/:projectId/list', '/projects/:projectId/calendar', '/projects/:projectId/expenses', '/projects/:projectId/tasks/:reference'].map(path => (
            <Route key={path} path={path} element={<EmptyState title="Workspace" description="This page is ready for its feature implementation." />} />
          ))}
        </Route>
        {ComponentShowcase && <Route path="/dev/components" element={<Suspense fallback={null}><ComponentShowcase /></Suspense>} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toast />
    </TooltipProvider>
  )
}

export default App
