import {
  WORKSPACE_NAME_MAX_LENGTH,
  matchesWorkspaceName,
  workspaceNameSchema,
} from "../../schemas/workspaces/workspaceSchema";
import { Compass, FolderKanban, Settings as SettingsIcon, TriangleAlert } from "../../assets/icons";
import type { FormEvent } from "react";
import { useContext, useState } from "react";
import { AppShellContext } from '../../layout/AppShellContext'
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiError } from "../../apis/client";
import { deleteWorkspace, renameWorkspace } from "../../apis/workspaces/workspacesApi";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Skeleton } from "../../components/ui/Skeleton";
import { WorkspaceSwitcher } from "../../components/workspaces/WorkspaceSwitcher";
import { useWorkspaces } from "../../hooks/workspaces/useWorkspaces";
import { can, roleLabel } from "../../services/workspaces/workspaceRoles";
import type { DangerSectionProps, NameSectionProps, SettingsShellProps } from "../../types/workspaces";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

/** The settings page shares the app shell: the same sidebar (with the
 *  workspace switcher) as the rest of the app, plus a breadcrumb topbar. */
function SettingsShell({
  workspaceId,
  workspaceName,
  children,
}: SettingsShellProps) {
  const embedded = useContext(AppShellContext)
  const Content = embedded ? 'section' : 'main'
  return (
    <div className={embedded ? 'min-h-full' : 'app-shell'}>
      {!embedded && <aside className="sidebar">
        <a className="brand" href="#" aria-label="Aforium home">
          <span className="brand-mark">a</span>
          <span>aforium</span>
        </a>
        <WorkspaceSwitcher currentId={workspaceId} currentName={workspaceName} />
        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Workspace navigation">
          <Link className="nav-item" to={`/w/${encodeURIComponent(workspaceId)}`}>
            <FolderKanban size={18} /> Projects
          </Link>
          <span className="nav-item" aria-current="page">
            <SettingsIcon size={18} /> Settings
          </span>
        </nav>
      </aside>}

      <Content className={embedded ? 'min-w-0' : 'main-content'}>
        <header className="topbar">
          <div className="breadcrumb">
            <span>{workspaceName ?? "Workspace"}</span>
            <span className="crumb-slash">/</span>
            <strong>Settings</strong>
          </div>
        </header>
        <section className="page-content">
          <div className="mx-auto w-full max-w-xl">{children}</div>
        </section>
      </Content>
    </div>
  );
}

function NameSection({ workspace, onRenamed }: NameSectionProps) {
  const [name, setName] = useState(workspace.name);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const canRename = can(workspace.role, "rename");

  async function save(event: FormEvent) {
    event.preventDefault();
    const parsedName = workspaceNameSchema.safeParse(name);
    if (!parsedName.success) {
      setError(parsedName.error.issues[0].message);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const renamed = await renameWorkspace(workspace.id, parsedName.data);
      await onRenamed();
      setName(renamed.name);
      toast.success("Workspace renamed.");
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.fields?.name?.length
          ? caught.fields.name[0]
          : errorMessage(caught),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="ui-panel p-5 shadow-card sm:p-6">
      <h2 className="text-h2 font-semibold">Workspace name</h2>
      {canRename ? (
        <form onSubmit={(event) => void save(event)} noValidate className="mt-3 flex flex-col gap-3">
          <Input
            label="Name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={error}
            maxLength={WORKSPACE_NAME_MAX_LENGTH}
          />
          <Button
            type="submit"
            className="self-start"
            loading={saving}
            disabled={matchesWorkspaceName(name, workspace.name)}
          >
            Save name
          </Button>
        </form>
      ) : (
        <div className="mt-3 flex flex-col gap-1.5">
          <Input label="Name" value={workspace.name} readOnly />
          <p className="text-cap text-ink-3">
            Only owners and admins can rename this workspace.
          </p>
        </div>
      )}
    </section>
  );
}

function DangerSection({ workspace }: DangerSectionProps) {
  const { workspaces, reload } = useWorkspaces();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const confirmed = matchesWorkspaceName(confirmation, workspace.name);

  function close(next: boolean) {
    if (deleting) return;
    setOpen(next);
    if (!next) {
      setConfirmation("");
      setError("");
    }
  }

  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await deleteWorkspace(workspace.id);
      const next = workspaces.find((candidate) => candidate.id !== workspace.id);
      toast.success(`${workspace.name} was deleted.`);
      await navigate(next ? `/w/${encodeURIComponent(next.id)}` : "/welcome", { replace: true });
      void reload();
    } catch (caught) {
      setError(errorMessage(caught));
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-card border border-negative/35 bg-surface p-5 shadow-card sm:p-6">
      <h2 className="flex items-center gap-2 text-h2 font-semibold text-negative">
        <TriangleAlert size={17} aria-hidden="true" />
        Danger zone
      </h2>
      <p className="mt-2 text-sm text-ink-2">
        Deleting a workspace permanently removes its projects, tasks, boards and budgets for
        everyone. This cannot be undone.
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        Delete this workspace
      </Button>

      <Modal
        open={open}
        onOpenChange={close}
        title={`Delete ${workspace.name}?`}
        description="This permanently deletes the workspace and everything in it for every member."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => close(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button variant="danger" disabled={!confirmed} loading={deleting} onClick={() => void remove()}>
              Delete workspace
            </Button>
          </>
        }
      >
        <Input
          label={`Type “${workspace.name}” to confirm`}
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          placeholder={workspace.name}
          error={error}
        />
      </Modal>
    </section>
  );
}

export default function WorkspaceSettingsPage() {
  const { workspaceId = "" } = useParams();
  const { workspaces, loading, loaded, error, reload } = useWorkspaces();
  const workspace = workspaces.find((candidate) => candidate.id === workspaceId);

  return (
    <SettingsShell workspaceId={workspaceId} workspaceName={workspace?.name}>
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="text-title font-semibold tracking-[-.02em]">Workspace settings</h1>
        {workspace && workspace.role && (
          <Badge variant="neutral">{roleLabel(workspace.role)}</Badge>
        )}
      </header>

      {!loaded && loading && (
        <div className="mt-6 flex flex-col gap-4" role="status" aria-label="Loading workspace settings">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      )}

      {!loaded && !loading && error && (
        <div role="alert" className="mt-6 ui-panel p-6 text-center shadow-card">
          <p className="text-body font-semibold">We couldn’t load this workspace.</p>
          <p className="mt-1 text-sm text-ink-3">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={() => void reload()}>
            Try again
          </Button>
        </div>
      )}

      {loaded && !workspace && (
        <div className="mt-6 ui-panel-raised">
          <EmptyState
            icon={<Compass size={22} />}
            title="Workspace not found"
            description="It may have been deleted, or you may not be a member of it."
          />
        </div>
      )}

      {workspace && (
        <div className="mt-6 flex flex-col gap-4">
          <NameSection workspace={workspace} onRenamed={reload} />
          {can(workspace.role, "delete") && <DangerSection workspace={workspace} />}
        </div>
      )}
    </SettingsShell>
  );
}
