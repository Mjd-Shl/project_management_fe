import { Compass, LoaderCircle } from "../../assets/icons";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { useWorkspaces } from "../../hooks/workspaces/useWorkspaces";
import type { FullPageErrorProps } from "../../types/workspaces";
import type { ChildrenProps } from "../../types/ui";
import WorkspaceHomePage from "./WorkspaceHomePage";

function FullPage({ children }: ChildrenProps) {
  return (
    <div className="grid min-h-dvh place-items-center bg-canvas p-4">
      {children}
    </div>
  );
}

function FullPageLoading() {
  return (
    <FullPage>
      <div role="status" className="flex flex-col items-center gap-3 text-ink-3">
        <LoaderCircle size={28} className="motion-safe:animate-spin" aria-hidden="true" />
        <span className="text-sm">Loading your workspaces…</span>
      </div>
    </FullPage>
  );
}

function FullPageError({ message, onRetry, retrying }: FullPageErrorProps) {
  return (
    <FullPage>
      <div role="alert" className="w-full max-w-sm ui-panel p-6 text-center shadow-card">
        <h1 className="text-h2 font-semibold">We couldn’t load your workspaces</h1>
        <p className="mt-1.5 text-sm text-ink-3">{message}</p>
        <Button className="mt-4" variant="secondary" loading={retrying} onClick={onRetry}>
          Try again
        </Button>
      </div>
    </FullPage>
  );
}

/** Route for "/": sends the user to their workspace, or to first-run. */
export default function WorkspaceGate() {
  const { workspaces, loading, loaded, error, reload } = useWorkspaces();
  if (!loaded && loading) return <FullPageLoading />;
  if (!loaded && error) return <FullPageError message={error} onRetry={() => void reload()} retrying={loading} />;
  if (workspaces.length === 0) return <Navigate to="/welcome" replace />;
  return <Navigate to={`/w/${encodeURIComponent(workspaces[0].id)}`} replace />;
}

/** Route for "/w/:workspaceId": the workspace dashboard. */
export function WorkspaceDashboard() {
  const { workspaceId = "" } = useParams();
  const { workspaces, loaded } = useWorkspaces();
  const navigate = useNavigate();

  if (loaded && !workspaces.some((workspace) => workspace.id === workspaceId)) {
    return (
      <FullPage>
        <div className="w-full max-w-sm ui-panel-raised">
          <EmptyState
            icon={<Compass size={22} />}
            title="Workspace not found"
            description="It may have been deleted, or you may not be a member of it."
            action={
              <Button variant="secondary" onClick={() => void navigate("/")}>
                Go to my workspace
              </Button>
            }
          />
        </div>
      </FullPage>
    );
  }
  return <WorkspaceHomePage />;
}
