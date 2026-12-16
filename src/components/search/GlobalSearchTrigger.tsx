import { Search } from "../../assets/icons/index";
import { Button } from "../ui/Button";

export default function GlobalSearchTrigger() {
  return (
    <Button
      variant="secondary"
      aria-label="Search projects and tasks"
      aria-haspopup="dialog"
      aria-keyshortcuts="Control+k Meta+k"
      className="min-w-0 text-ink-3"
      onClick={() => window.dispatchEvent(new Event("global-search:open"))}
    >
      <Search size={16} aria-hidden="true" />
      <span className="hidden sm:inline">Search projects and tasks</span>
      <span className="sm:hidden">Search</span>
      <kbd
        aria-hidden="true"
        className="ml-3 hidden text-cap text-ink-3 lg:inline"
      >
        Ctrl/Cmd+K
      </kbd>
    </Button>
  );
}
