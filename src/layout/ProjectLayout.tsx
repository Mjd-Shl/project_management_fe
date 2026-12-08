import { useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  CalendarDays,
  Columns3,
  List,
  Plus,
  Search,
  Settings,
  Wallet,
} from "lucide-react";
import { AvatarGroup } from "../components/ui/AvatarGroup";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { Select } from "../components/ui/Select";
import { useProjectView } from "../services/projectView";
import { addTask, labelOptions } from "../services/workspaceStore";

export default function ProjectLayout() {
  const { state, project, params, filter } = useProjectView();
  const navigate = useNavigate();
  const location = useLocation();
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const isBoard = location.pathname.endsWith("/board");
  const contained = isBoard || location.pathname.endsWith("/expenses");
  const canEdit = state.profile.role !== "Viewer" && !project?.archived;
  if (!project)
    return (
      <EmptyState
        title="Project not found"
        description="This project may have been removed or you may not have access."
        action={
          <Link to={`/w/${state.workspace.id}/projects`}>
            <Button variant="secondary">Back to projects</Button>
          </Link>
        }
      />
    );
  const tabs = [
    { id: "board", label: "Board", icon: Columns3 },
    { id: "list", label: "List", icon: List },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "expenses", label: "Expenses", icon: Wallet },
  ];
  return (
    <div
      className={`flex min-w-0 flex-col ${contained ? "h-full min-h-0 overflow-hidden" : "min-h-full"}`}
    >
      <header className="shrink-0 border-b border-line bg-surface px-4 pt-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-3">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-menu text-cap font-bold tracking-wide text-primary-ink"
            style={{ backgroundColor: project.color }}
          >
            {project.key}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-title font-semibold tracking-[-.02em]">
              {project.name}
            </h1>
            <p className="mt-1 line-clamp-1 text-sm text-ink-3">
              {project.description}
            </p>
          </div>
          <div className="hidden sm:block">
            <AvatarGroup
              users={state.members.filter((member) =>
                project.memberIds.includes(member.id),
              )}
              size="sm"
            />
          </div>
          <Link to={`/w/${state.workspace.id}/projects?edit=${project.id}`}>
            <Button variant="secondary">
              <Settings size={16} />
              <span className="hidden sm:inline">Project settings</span>
            </Button>
          </Link>
          {!isBoard && (
            <Button disabled={!canEdit} onClick={() => setAdding(true)}>
              <Plus size={16} />
              New task
            </Button>
          )}
        </div>
        <div className="mt-3.5 flex flex-wrap items-end gap-1">
          <nav aria-label="Project views" className="flex overflow-x-auto">
            {tabs.map((tab) => (
              <NavLink
                key={tab.id}
                to={`/projects/${project.id}/${tab.id}${params.size ? `?${params}` : ""}`}
                className={({ isActive }) =>
                  `relative inline-flex h-10 items-center gap-2 px-3 text-[13.5px] font-medium whitespace-nowrap ${isActive ? "text-ink after:absolute after:right-2 after:bottom-0 after:left-2 after:h-0.5 after:rounded-full after:bg-gold" : "text-ink-3 hover:text-ink"}`
                }
              >
                <tab.icon size={16} />
                {tab.label}
              </NavLink>
            ))}
          </nav>
          <span className="flex-1" />
          {!isBoard && !location.pathname.endsWith("/expenses") && (
            <div className="mb-1.5 flex w-full flex-wrap items-center gap-2 xl:w-auto">
              <div className="relative min-w-0 flex-1 xl:w-50">
                <Search
                  size={16}
                  className="absolute top-2.5 left-3 z-10 text-ink-3"
                />
                <Input
                  aria-label="Filter tasks"
                  placeholder="Filter tasks"
                  className="pl-9"
                  value={params.get("q") ?? ""}
                  onChange={(event) => filter("q", event.target.value)}
                />
              </div>
              <Select
                aria-label="Assignee filter"
                value={params.get("assignee") ?? ""}
                onChange={(event) => filter("assignee", event.target.value)}
                options={[
                  { value: "", label: "Assignee" },
                  ...state.members.map((member) => ({
                    value: member.id,
                    label: member.name,
                  })),
                ]}
              />
              <Select
                aria-label="Label filter"
                value={params.get("label") ?? ""}
                onChange={(event) => filter("label", event.target.value)}
                options={[
                  { value: "", label: "Label" },
                  ...labelOptions.map((label) => ({ value: label, label })),
                ]}
              />
            </div>
          )}
        </div>
      </header>
      {project.archived && (
        <p
          role="status"
          className="m-0 border-b border-warning/20 bg-warning-soft px-8 py-3 text-sm text-warning"
        >
          This project is archived.
        </p>
      )}
      <Outlet />
      <Modal
        open={adding}
        onOpenChange={setAdding}
        title="New task"
        description={`Add a task to ${project.name}.`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setAdding(false)}>
              Cancel
            </Button>
            <Button type="submit" form="new-task">
              Create task
            </Button>
          </>
        }
      >
        <form
          id="new-task"
          onSubmit={(event) => {
            event.preventDefault();
            if (!title.trim()) {
              setError("Enter a task title.");
              return;
            }
            const task = addTask(project.id, title);
            setAdding(false);
            setTitle("");
            setError("");
            if (task)
              navigate(`/projects/${project.id}/tasks/${task.reference}`);
          }}
        >
          <Input
            autoFocus
            label="Task title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            error={error}
            maxLength={250}
          />
        </form>
      </Modal>
    </div>
  );
}
