import { Building2, Check, ChevronsUpDown, Plus, Settings } from "../../assets/icons/index";
import { useContext } from "react";
import { useNavigate } from "react-router-dom";
import { WorkspacesContext } from "../../services/workspaces/workspaceContext";
import type { WorkspaceSwitcherProps } from "../../types/components/workspaces/WorkspaceSwitcher";
import { Dropdown } from "../ui/Dropdown";

/** The sidebar workspace switcher. Picking a workspace goes to its
 *  dashboard; the current one is marked. Styled with the sidebar's own
 *  `.workspace-switcher` classes so it sits naturally in the navy rail.
 *  While the workspace list is unavailable the menu simply offers fewer
 *  entries, and `currentName` labels the trigger until the list arrives. */
export function WorkspaceSwitcher({ currentId, currentName }: WorkspaceSwitcherProps) {
  const workspaces = useContext(WorkspacesContext)?.workspaces ?? [];
  const navigate = useNavigate();
  const current = workspaces.find((workspace) => workspace.id === currentId)
    ?? (currentName ? { id: currentId, name: currentName } : undefined);

  return (
    <Dropdown
      align="start"
      trigger={
        <button type="button" className="workspace-switcher" aria-label="Switch workspace">
          <span className="workspace-icon" aria-hidden="true">
            {(current?.name ?? "W").charAt(0).toUpperCase()}
          </span>
          <span className="workspace-copy">
            <strong>{current?.name ?? "Workspace"}</strong>
            <small>Switch workspace</small>
          </span>
          <ChevronsUpDown size={15} aria-hidden="true" />
        </button>
      }
      items={[
        ...workspaces.map((workspace) => ({
          id: workspace.id,
          label: workspace.name,
          icon: workspace.id === currentId ? <Check size={15} /> : <Building2 size={15} />,
          onSelect: () => void navigate(`/w/${encodeURIComponent(workspace.id)}`),
        })),
        {
          id: "workspace-settings",
          label: "Workspace settings",
          icon: <Settings size={15} />,
          onSelect: () => void navigate(`/w/${encodeURIComponent(currentId)}/settings`),
        },
        {
          id: "create-workspace",
          label: "Create workspace",
          icon: <Plus size={15} />,
          onSelect: () => void navigate("/welcome"),
        },
      ]}
    />
  );
}
