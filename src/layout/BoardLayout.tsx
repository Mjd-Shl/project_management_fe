import { useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, NavLink, useLocation, useParams } from "react-router-dom";
import {
  ChevronRight,
  Columns3,
  LayoutDashboard,
  ListTodo,
  FolderKanban,
  Menu,
  List,
  CalendarDays,
  Receipt,
} from "lucide-react";
import { AvatarGroup } from "../components/ui/AvatarGroup";
import { Drawer } from "../components/ui/Drawer";
import { IconButton } from "../components/ui/IconButton";
import { WorkspaceSwitcher } from "../components/WorkspaceSwitcher";
import type { BoardData } from "../types/board";
import { AppShellContext, AppShellProjectsContext } from "./AppShellContext";
import GlobalSearchTrigger from "../components/GlobalSearchTrigger";
import { Badge } from "../components/ui/Badge";
import { useMyTasks } from "../services/myTasksContext";
import type { MyTasksProjectData } from "../services/myTasks";
import logo from "../assets/taskline-logo.svg";

// Shared project shell from the merged board implementation. No unmerged layouts are imported.
export type ProjectShellData = Pick<
  BoardData,
  "project" | "projects" | "workspace" | "canEdit"
>;
export type WorkspaceShellData = Pick<BoardData, "projects" | "workspace">;
export default function BoardLayout({
  data,
  children,
  view = "Board",
  myTasksProjects,
  myTasksProjectsFailed = false,
}: {
  data: ProjectShellData | WorkspaceShellData | null;
  children: ReactNode;
  view?: "Board" | "List" | "Calendar" | "Expenses" | "My Tasks" | "Dashboard";
  myTasksProjects?: MyTasksProjectData;
  myTasksProjectsFailed?: boolean;
}) {
  const embedded = useContext(AppShellContext);
  const updateShellProjects = useContext(AppShellProjectsContext);
  const Content = embedded ? "section" : "main";
  const [menu, setMenu] = useState(false);
  const { search } = useLocation();
  const { workspaceId: routeWorkspaceId } = useParams();
  const projectData = data && "project" in data ? data : null;
  const workspaceId =
    projectData?.workspace.id ?? data?.workspace.id ?? routeWorkspaceId;
  const myTasks = useMyTasks(
    workspaceId,
    view === "Dashboard" && !myTasksProjectsFailed,
  );
  const loadMyTasks = myTasks.load;
  useEffect(() => {
    if (view === "Dashboard" && myTasksProjects) {
      void loadMyTasks(false, myTasksProjects);
      if (workspaceId) updateShellProjects?.(workspaceId, myTasksProjects.projects);
    }
  }, [loadMyTasks, myTasksProjects, view, workspaceId, updateShellProjects]);
  const workspacePath = workspaceId
    ? `/w/${encodeURIComponent(workspaceId)}`
    : "/";
  const sidebar = (
    <div className="flex h-full flex-col bg-nav text-nav-ink">
      <Link
        to="/"
        className="flex h-16 shrink-0 items-center gap-2.5 px-4 text-sm font-bold tracking-[.16em] text-primary-ink"
      >
        <img src={logo} alt="" width={28} height={28} />
        TASKLINE
      </Link>
      <div className="mx-3 mb-4">
        <WorkspaceSwitcher
          currentId={workspaceId ?? ""}
          currentName={data?.workspace.name}
        />
      </div>
      <nav aria-label="Workspace navigation" className="px-3">
        <NavLink
          to={workspacePath}
          end
          onClick={() => setMenu(false)}
          className={({ isActive }) =>
            `flex h-9 items-center gap-2 rounded-control px-3 text-sm ${isActive ? "bg-nav-2 text-primary-ink" : "text-nav-muted hover:bg-nav-2"}`
          }
        >
          <LayoutDashboard size={16} />
          <span>Dashboard</span>
        </NavLink>
        <NavLink
          to={workspaceId ? `${workspacePath}/my-tasks` : "/"}
          onClick={() => setMenu(false)}
          className={({ isActive }) =>
            `flex h-9 items-center gap-2 rounded-control px-3 text-sm ${isActive ? "bg-nav-2 text-primary-ink" : "text-nav-muted hover:bg-nav-2"}`
          }
        >
          <ListTodo size={16} />
          <span>My Tasks</span>
          {!myTasks.loading &&
            myTasks.data &&
            myTasks.overdueAndTodayCount > 0 && (
            <Badge
              variant="neutral"
              data-testid="my-tasks-overdue-count"
              aria-label={`${myTasks.overdueAndTodayCount} overdue or due today`}
              className="ml-auto bg-nav-2! text-nav-ink!"
            >
              {myTasks.overdueAndTodayCount}
            </Badge>
          )}
        </NavLink>
        <Link
          to={`${workspacePath}/projects`}
          onClick={() => setMenu(false)}
          className="flex h-9 items-center gap-2 rounded-control px-3 text-sm hover:bg-nav-2"
        >
          <FolderKanban size={16} />
          Projects
        </Link>
      </nav>
      <p className="mt-5 px-6 text-cap font-semibold tracking-wide text-nav-muted uppercase">
        Projects
      </p>
      <nav
        aria-label="Projects"
        className="mt-2 flex min-h-0 flex-col gap-1 overflow-y-auto px-3"
      >
        {data?.projects
          .filter((project) => !project.archived)
          .map((project) => (
            <Link
              key={project.id}
              to={`/projects/${encodeURIComponent(project.id)}/board`}
              onClick={() => setMenu(false)}
              aria-current={project.id === projectData?.project.id ? "page" : undefined}
              className={`flex h-8 shrink-0 items-center gap-2 rounded-control px-3 text-sm ${project.id === projectData?.project.id ? "bg-nav-2 text-primary-ink" : "text-nav-muted hover:bg-nav-2"}`}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: project.color }}
              />
              <span className="truncate">{project.name}</span>
            </Link>
          ))}
      </nav>
    </div>
  );
  return (
    <div
      className={embedded ? "flex h-full w-full overflow-hidden bg-canvas" : "grid h-dvh w-full overflow-hidden bg-canvas md:grid-cols-[248px_minmax(0,1fr)]"}
      data-testid="board-shell"
    >
      {!embedded && <>
      <aside aria-label="Main sidebar" className="hidden min-h-0 md:block">
        {sidebar}
      </aside>
      <Drawer open={menu} onOpenChange={setMenu} title="Navigation" side="left">
        <div className="-mx-6 h-full">{sidebar}</div>
      </Drawer>
      </>}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        {!embedded && <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
          <IconButton
            icon={<Menu size={18} />}
            label="Open menu"
            className="md:hidden!"
            onClick={() => setMenu(true)}
          />
          <nav
            aria-label="Breadcrumbs"
            className="flex min-w-0 items-center gap-2 text-sm text-ink-3"
          >
            <Link to={workspacePath}>{data?.workspace.name ?? "Workspace"}</Link>
            {projectData && (
              <>
                <ChevronRight size={14} />
                <span className="truncate">
                  {projectData.project.name}
                </span>
              </>
            )}
            <ChevronRight size={14} />
            <b className="font-semibold text-ink">{view}</b>
          </nav>
          <span className="flex-1" />
          <GlobalSearchTrigger />
          {projectData && (
            <span className="text-cap text-ink-3">
              {projectData.canEdit ? "Member" : "Read-only"}
            </span>
          )}
        </header>}
        <Content className="mx-auto flex min-h-0 w-full min-w-0 max-w-[1440px] flex-1 flex-col overflow-hidden">
          {projectData && (
            <header className="shrink-0 border-b border-line bg-surface px-4 pt-5 sm:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-menu text-cap font-bold text-primary-ink"
                  style={{ backgroundColor: projectData.project.color }}
                >
                  {projectData.project.key}
                </span>
                <div className="min-w-0 flex-1">
                  <h1 className="m-0! text-title! font-semibold tracking-[-.02em]">
                    {projectData.project.name}
                  </h1>
                  <p className="mt-1 line-clamp-1 text-sm text-ink-3">
                    {projectData.project.description}
                  </p>
                </div>
                <div className="hidden sm:block">
                  <AvatarGroup
                    users={projectData.project.members.map((member) => ({
                      ...member,
                      src: member.avatarUrl ?? undefined,
                    }))}
                    size="sm"
                  />
                </div>
              </div>
              <nav aria-label="Project views" className="mt-3.5 flex overflow-x-auto">
                <NavLink
                  to={`/projects/${encodeURIComponent(projectData.project.id)}/board`}
                  className={({ isActive }) =>
                    `inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium ${isActive ? "border-gold text-ink" : "border-transparent text-ink-3"}`
                  }
                >
                  <Columns3 size={16} />
                  Board
                </NavLink>
                <NavLink
                  to={`/projects/${encodeURIComponent(projectData.project.id)}/tasks${search}`}
                  className={({ isActive }) =>
                    `inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium ${isActive ? "border-gold text-ink" : "border-transparent text-ink-3 hover:text-ink"}`
                  }
                >
                  <List size={16} />
                  List
                </NavLink>
                <NavLink
                  to={`/projects/${encodeURIComponent(projectData.project.id)}/calendar${search}`}
                  className={({ isActive }) =>
                    `inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium ${isActive ? "border-gold text-ink" : "border-transparent text-ink-3 hover:text-ink"}`
                  }
                >
                  <CalendarDays size={16} />
                  Calendar
                </NavLink>
                <NavLink
                  to={`/projects/${encodeURIComponent(projectData.project.id)}/expenses`}
                  className={({ isActive }) =>
                    `inline-flex h-10 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium ${isActive ? "border-gold text-ink" : "border-transparent text-ink-3"}`
                  }
                >
                  <Receipt size={16} />
                  Expenses
                </NavLink>
              </nav>
            </header>
          )}
          {projectData?.project.archived && (
            <p
              role="status"
              className="m-0 shrink-0 bg-warning-soft px-8 py-3 text-sm text-warning"
            >
              {view === "Expenses"
                ? "This project is archived. Expenses are read-only."
                : view === "List"
                  ? "This project is archived. The task list is read-only."
                  : view === "Calendar"
                    ? "This project is archived. The calendar is read-only."
                  : "This project is archived. The board is read-only."}
            </p>
          )}
          {children}
        </Content>
      </div>
    </div>
  );
}
