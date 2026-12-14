import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FolderKanban, ListTodo, History } from "lucide-react";
import { Modal } from "./ui/Modal";
import { Button } from "./ui/Button";
import { useGlobalSearch } from "../services/useGlobalSearch";
import { useSearchHistory } from "../services/useSearchHistory";
import { taskDetailsPath } from "../services/taskTable";
import type { SearchResults } from "../services/globalSearchApi";

type Choice =
  | { kind: "project"; value: SearchResults["projects"][number] }
  | { kind: "task"; value: SearchResults["tasks"][number] }
  | { kind: "recent"; term: string };

export default function GlobalSearch({ workspaceId }: { workspaceId: string }) {
  const [open, setOpen] = useState(false);
  const [cycle, setCycle] = useState(0);
  const [query, setQuery] = useState({ text: "", revision: 0 });
  const [selection, setSelection] = useState({ key: "", index: 0 });
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const navigate = useNavigate();
  const search = useGlobalSearch(query.text, query.revision, open, workspaceId);
  const history = useSearchHistory(open, cycle, workspaceId);
  const term = query.text.trim();
  const options: Choice[] = term
    ? [
        ...search.data.projects.map((value) => ({
          kind: "project" as const,
          value,
        })),
        ...search.data.tasks.map((value) => ({ kind: "task" as const, value })),
      ]
    : history.terms.map((term) => ({ kind: "recent", term }));
  const key = term ? search.key : JSON.stringify([cycle, history.terms]);
  const active =
    selection.key === key
      ? Math.min(selection.index, Math.max(0, options.length - 1))
      : 0;
  const optionId = (index: number) => `${id}-option-${index}`;
  useEffect(() => {
    const show = () => {
      if (open) {
        input.current?.focus();
        return;
      }
      setQuery((value) => ({ text: "", revision: value.revision + 1 }));
      setCycle((value) => value + 1);
      setOpen(true);
    };
    const shortcut = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === "k"
      ) {
        event.preventDefault();
        if (!event.repeat) show();
      }
    };
    const signout = () => {
      setOpen(false);
      setQuery((value) => ({ text: "", revision: value.revision + 1 }));
    };
    window.addEventListener("global-search:open", show);
    window.addEventListener("keydown", shortcut);
    window.addEventListener("auth:signout", signout);
    return () => {
      window.removeEventListener("global-search:open", show);
      window.removeEventListener("keydown", shortcut);
      window.removeEventListener("auth:signout", signout);
    };
  }, [open]);
  function choose(choice: Choice) {
    if (choice.kind === "recent") {
      setQuery((value) => ({
        text: choice.term,
        revision: value.revision + 1,
      }));
      input.current?.focus();
      return;
    }
    history.remember(term);
    setOpen(false);
    navigate(
      choice.kind === "project"
        ? `/projects/${encodeURIComponent(choice.value.id)}/board`
        : taskDetailsPath(choice.value.projectId, choice.value.reference),
    );
  }
  function option(choice: Choice, index: number) {
    return (
      <button
        key={optionId(index)}
        id={optionId(index)}
        type="button"
        role="option"
        aria-selected={index === active}
        tabIndex={-1}
        className={`flex w-full items-start gap-3 rounded-control p-3 text-left ${index === active ? "bg-surface-3 ring-1 ring-line" : "hover:bg-surface-2"}`}
        onMouseDown={(event) => event.preventDefault()}
        onMouseMove={() => setSelection({ key, index })}
        onClick={() => choose(choice)}
      >
        {choice.kind === "project" ? (
          <FolderKanban
            aria-hidden
            size={18}
            className="mt-0.5 shrink-0 text-ink-3"
          />
        ) : choice.kind === "task" ? (
          <ListTodo
            aria-hidden
            size={18}
            className="mt-0.5 shrink-0 text-ink-3"
          />
        ) : (
          <History
            aria-hidden
            size={18}
            className="mt-0.5 shrink-0 text-ink-3"
          />
        )}
        <span className="min-w-0 flex-1 break-words text-sm">
          {choice.kind === "recent" ? (
            choice.term
          ) : choice.kind === "project" ? (
            <>
              <span className="font-semibold">{choice.value.name}</span>{" "}
              <span className="ml-2 text-cap text-ink-3">
                {choice.value.key}
              </span>
            </>
          ) : (
            <>
              <span className="mr-2 font-mono text-cap text-ink-3">
                {choice.value.reference}
              </span>{" "}
              <span className="font-medium">{choice.value.title}</span>
              <span className="mt-1 block text-cap text-ink-3">
                {choice.value.projectName}
              </span>
            </>
          )}
        </span>
      </button>
    );
  }
  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Search projects and tasks"
      description="Search project names, task titles, or task references."
      size="lg"
      closeLabel="Close search"
    >
      <input
        ref={input}
        autoFocus
        type="text"
        role="combobox"
        aria-label="Search query"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={`${id}-results`}
        aria-activedescendant={options.length ? optionId(active) : undefined}
        autoComplete="off"
        maxLength={100}
        placeholder="Search projects, tasks, or WEB-12"
        value={query.text}
        className="h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-body outline-none focus:border-primary focus:ring-2 focus:ring-gold/30"
        onChange={(event) => {
          const text = event.target.value;
          setQuery((value) => ({ text, revision: value.revision + 1 }));
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
          }
          if (["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            if (options.length) {
              const next =
                (active +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  options.length) %
                options.length;
              setSelection({ key, index: next });
              document
                .getElementById(optionId(next))
                ?.scrollIntoView({ block: "nearest" });
            }
          }
          if (event.key === "Enter") {
            event.preventDefault();
            if (options.length) choose(options[active]);
            else if (term && !search.searching && !search.error)
              history.remember(term);
          }
        }}
      />
      {search.searching && (
        <p role="status" aria-live="polite" className="text-sm text-ink-3">
          Searching{"\u2026"}
        </p>
      )}
      {search.error && (
        <div role="alert">
          <p className="text-sm text-negative">{search.error}</p>
          <Button size="sm" variant="secondary" onClick={search.retry}>
            Retry search
          </Button>
        </div>
      )}
      <div
        id={`${id}-results`}
        role="listbox"
        aria-label="Search results"
        aria-busy={search.searching}
        className="max-h-[50dvh] min-h-0 space-y-3 overflow-y-auto"
      >
        {!term && history.terms.length > 0 && (
          <div role="group" aria-label="Recent searches">
            <p aria-hidden className="mb-1 text-cap font-semibold text-ink-3">
              Recent searches
            </p>
            {options.map(option)}
          </div>
        )}
        {term && search.data.projects.length > 0 && (
          <div role="group" aria-label="Projects">
            <p aria-hidden className="mb-1 text-cap font-semibold text-ink-3">
              Projects
            </p>
            {options.slice(0, search.data.projects.length).map(option)}
          </div>
        )}
        {term && search.data.tasks.length > 0 && (
          <div role="group" aria-label="Tasks">
            <p aria-hidden className="mb-1 text-cap font-semibold text-ink-3">
              Tasks
            </p>
            {options
              .slice(search.data.projects.length)
              .map((choice, index) =>
                option(choice, index + search.data.projects.length),
              )}
          </div>
        )}
      </div>
      {!term && !history.terms.length && (
        <p className="text-sm text-ink-3">
          Start typing to find a project or task.
        </p>
      )}
      {term && !search.searching && !search.error && !options.length && (
        <p role="status" className="text-sm text-ink-3">
          No results for "{term}".
        </p>
      )}
      {!term && history.terms.length > 0 && (
        <Button size="sm" variant="ghost" onClick={history.clear}>
          Clear recent searches
        </Button>
      )}
      <p className="text-cap text-ink-3">
        Up/Down to select. Enter to open. Escape to close.
      </p>
    </Modal>
  );
}
