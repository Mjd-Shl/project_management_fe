import { zodResolver } from "@hookform/resolvers/zod";
import { MoreHorizontal, Plus, Trash2, X } from "../../assets/icons/index";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import Markdown from "react-markdown";
import {
  useLocation,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Checkbox";
import { Drawer } from "../../components/ui/Drawer";
import { Dropdown } from "../../components/ui/Dropdown";
import { EmptyState } from "../../components/ui/EmptyState";
import { IconButton } from "../../components/ui/IconButton";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { Textarea } from "../../components/ui/Textarea";
import { useTaskEdits } from "../../hooks/tasks/useTaskEdits";
import type { WorkspaceLabel } from "../../types/api/tasks/taskDetailApi";
import type { FieldStatusProps, ChecklistItemFormValues, TaskReturnLocationState, TaskEditorProps } from "../../types/pages/tasks/TaskPanelPage";
import type { TaskBoard } from "../../types/hooks/tasks/useTaskEdits";
import TaskDiscussion from "./TaskDiscussion";

import {
  archiveTask,
  createWorkspaceLabel,
  loadWorkspaceLabels,
} from "../../apis/tasks/taskDetailApi";

import { moveBoardTask } from "../../apis/board/boardApi";
import {
  checklistTextSchema,
  descriptionEditSchema,
  labelNameSchema,
  titleEditSchema,
} from "../../services/tasks/taskDetailValidation";
import type { BoardTask } from "../../types/shared/board";

export default function TaskPanelPage() {
  const board = useOutletContext<TaskBoard>(),
    { reference = "", projectId = "" } = useParams();
  const location = useLocation(),
    navigate = useNavigate();
  const task = board.data?.tasks.find((item) => item.reference === reference);
  const boardPath = `/projects/${encodeURIComponent(projectId)}/board`;
  const requested = (location.state as TaskReturnLocationState | null)
    ?.taskReturnTo;
  const returnPaths = [
    ...["board", "tasks", "calendar"].map(view => `/projects/${encodeURIComponent(projectId)}/${view}`),
    ...(board.data
      ? [`/w/${encodeURIComponent(board.data.workspace.id)}`]
      : []),
  ];
  const returnTo = typeof requested === "string" && returnPaths.some(path =>
    requested === path || requested.startsWith(path + "?") || requested.startsWith(path + "#"),
  ) ? requested : boardPath;
  function close() {
    navigate(returnTo, { replace: true });
  }
  function restoreFocus(event: Event) {
    event.preventDefault();
    requestAnimationFrame(() => {
      // A previous panel's delayed unmount callback must not interrupt a new view
      // or blur an input in a newly opened dialog and trigger its autosave.
      if (
        window.location.pathname + window.location.search + window.location.hash !== returnTo ||
        document.querySelector('[role="dialog"][data-state="open"]') ||
        (document.activeElement !== document.body && document.activeElement?.isConnected)
      ) return;
      const link = Array.from(
        document.querySelectorAll<HTMLAnchorElement>("a[data-task-card-id]"),
      ).find((item) => item.dataset.taskCardId === task?.id);
      (
        link ??
        document.querySelector<HTMLElement>('[data-testid="board-scroll"]')
      )?.focus({ preventScroll: true });
    });
  }
  return (
    <Drawer
      open
      title={reference || "Task details"}
      description={board.data?.project.name ?? "Task details"}
      onOpenChange={(open) => {
        if (!open) close();
      }}
      onCloseAutoFocus={restoreFocus}
      onEscapeKeyDown={(event) => {
        if (
          event.target instanceof HTMLElement &&
          event.target.getAttribute("aria-expanded") === "true"
        )
          event.preventDefault();
      }}
    >
      {board.loading ? (
        <div role="status" aria-label="Loading task">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="mt-4 h-40 w-full" />
        </div>
      ) : !board.data ? (
        <EmptyState
          title="Could not load task"
          description={board.error}
          action={<Button onClick={board.reload}>Retry</Button>}
        />
      ) : !task ? (
        <EmptyState
          title="Task not found"
          description="This task may have been archived, removed or moved to another project."
          action={<Button onClick={close}>Back to board</Button>}
        />
      ) : (
        <>
          <TaskEditor
            key={"details-" + task.id}
            board={board}
            task={task}
            onArchived={close}
          />
          <TaskDiscussion
            key={"discussion-" + task.id}
            taskId={task.id}
            board={board}
          />
        </>
      )}
    </Drawer>
  );
}

function FieldStatus({
  name,
  edits,
  error,
}: FieldStatusProps) {
  const failure = error || edits.errors[name];
  return edits.saving[name] ? (
    <p
      role="status"
      aria-label={`Saving ${name}`}
      className="mt-1 text-cap text-ink-3"
    >
      Saving...
    </p>
  ) : failure ? (
    <div className="mt-1 flex items-center gap-2">
      <p role="alert" className="text-sm text-negative">
        {failure}
      </p>
      {!error && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void edits.retry(name)}
        >
          Retry {name}
        </Button>
      )}
    </div>
  ) : edits.saved[name] ? (
    <p
      role="status"
      aria-label={`Saved ${name}`}
      className="mt-1 text-cap text-positive"
    >
      Saved
    </p>
  ) : null;
}
function TaskEditor({
  board,
  task,
  onArchived,
}: TaskEditorProps) {
  const edits = useTaskEdits(board, task),
    shown = edits.displayed,
    data = board.data!;
  const [archiving, setArchiving] = useState(false),
    [archiveError, setArchiveError] = useState("");
  const canEdit = data.canEdit && !archiving;
  const title = useForm<z.infer<typeof titleEditSchema>>({
    resolver: zodResolver(titleEditSchema),
    defaultValues: { title: task.title },
    values: { title: task.title },
    resetOptions: { keepDirtyValues: true },
  });
  const description = useForm<z.infer<typeof descriptionEditSchema>>({
    resolver: zodResolver(descriptionEditSchema),
    defaultValues: { description: task.description },
    values: { description: task.description },
    resetOptions: { keepDirtyValues: true },
  });
  const newItem = useForm<ChecklistItemFormValues>({
    resolver: zodResolver(z.object({ text: checklistTextSchema })),
    defaultValues: { text: "" },
  });
  const [checklistError, setChecklistError] = useState("");
  const [labels, setLabels] = useState<WorkspaceLabel[]>([]),
    [labelQuery, setLabelQuery] = useState(""),
    [labelError, setLabelError] = useState(""),
    [labelsLoading, setLabelsLoading] = useState(true),
    [labelRetry, setLabelRetry] = useState(0),
    [creating, setCreating] = useState(false);
  const mounted = useRef(true),
    creatingRef = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void loadWorkspaceLabels(data.workspace.id, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setLabels(result);
          setLabelError("");
          setLabelsLoading(false);
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          setLabelsLoading(false);
          setLabelError(
            error instanceof Error ? error.message : "Could not load labels.",
          );
        }
      });
    return () => controller.abort();
  }, [data.workspace.id, labelRetry]);
  const saveTitle = title.handleSubmit(async (values) => {
    if (values.title !== task.title) await edits.save("title", values);
  });
  const saveDescription = description.handleSubmit(async (values) => {
    if (values.description !== task.description)
      await edits.save("description", values);
  });
  const addChecklistItem = newItem.handleSubmit(async (values) => {
    setChecklistError("");
    if (
      await edits.save("checklist", {
        checklist: [
          ...task.checklist,
          { id: crypto.randomUUID(), text: values.text, done: false },
        ],
      })
    )
      newItem.reset({ text: "" });
  });
  async function archive() {
    if (!data.canEdit || archiving || edits.isBusy() || creatingRef.current)
      return;
    const finish = board.beginDetailSave(task.id);
    if (!finish) return;
    setArchiving(true);
    setArchiveError("");
    try {
      await archiveTask(task.id);
      board.removeSavedTask(task.id);
      if (mounted.current) {
        toast.success("Task archived.");
        onArchived();
      }
    } catch (error) {
      if (mounted.current)
        setArchiveError(
          error instanceof Error
            ? error.message
            : "Could not archive the task.",
        );
    } finally {
      finish();
      if (mounted.current) setArchiving(false);
    }
  }
  async function createLabel() {
    if (!canEdit || creatingRef.current || edits.saving.labels) return;
    const parsed = labelNameSchema.safeParse(labelQuery);
    if (!parsed.success) {
      setLabelError(parsed.error.issues[0].message);
      return;
    }
    creatingRef.current = true;
    setCreating(true);
    setLabelError("");
    try {
      const created = await createWorkspaceLabel(
        data.workspace.id,
        parsed.data,
      );
      if (!mounted.current) return;
      setLabels((current) =>
        current.some((item) => item.id === created.id)
          ? current
          : [...current, created],
      );
      setLabelQuery("");
      await edits.save("labels", {
        labels: [...new Set([...task.labels, created.name])],
      });
    } catch (error) {
      if (mounted.current)
        setLabelError(
          error instanceof Error ? error.message : "Could not create label.",
        );
    } finally {
      creatingRef.current = false;
      if (mounted.current) setCreating(false);
    }
  }
  const matchingLabel = labels.some(
    (item) =>
      item.name.toLowerCase() ===
      labelQuery.trim().replace(/\s+/g, " ").toLowerCase(),
  );
  return (
    <div className="space-y-5 pb-4">
      <div className="flex items-center justify-between gap-3">
        <Badge variant={shown.priority}>{shown.priority}</Badge>
        {!data.canEdit && <span className="text-sm text-ink-3">Read-only</span>}
        {data.canEdit && (
          <Dropdown
            trigger={
              <IconButton
                label="Task actions"
                icon={<MoreHorizontal size={18} />}
                disabled={archiving}
              />
            }
            items={[
              {
                id: "archive",
                label: archiving ? "Archiving task..." : "Archive task",
                danger: true,
                disabled:
                  archiving ||
                  creating ||
                  Object.values(edits.saving).some(Boolean),
                onSelect: () => void archive(),
              },
            ]}
          />
        )}
      </div>
      {archiveError && (
        <p role="alert" className="text-sm text-negative">
          {archiveError}
        </p>
      )}
      {archiving && <p role="status">Archiving task...</p>}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void saveTitle();
        }}
        noValidate
      >
        <Input
          label="Title"
          readOnly={!canEdit}
          disabled={edits.saving.title || archiving}
          {...title.register("title")}
          onBlur={() => {
            if (canEdit) void saveTitle();
          }}
          error={title.formState.errors.title?.message}
          maxLength={250}
        />
        {canEdit && (
          <Button
            size="sm"
            variant="ghost"
            className="mt-1"
            type="submit"
            disabled={edits.saving.title}
          >
            Save title
          </Button>
        )}
        <FieldStatus name="title" edits={edits} />
      </form>
      <section aria-label="Status">
        <h3 className="mb-2 text-sm font-medium">Status</h3>
        <div className="flex flex-wrap gap-1.5">
          {data.columns.map((column) => (
            <Button
              key={column.id}
              size="sm"
              variant={shown.columnId === column.id ? "primary" : "secondary"}
              aria-pressed={shown.columnId === column.id}
              disabled={!canEdit || edits.saving.columnId}
              onClick={() => {
                if (column.id !== task.columnId)
                  void edits.save("columnId", { columnId: column.id }, () =>
                    moveBoardTask(task.id, column.id).then(({ data }) => ({
                      columnId: data.columnId,
                    })),
                  );
              }}
            >
              {column.name}
            </Button>
          ))}
        </div>
        <FieldStatus name="columnId" edits={edits} />
      </section>
      <section aria-label="Description">
        <h3 className="mb-2 text-sm font-medium">Description</h3>
        {data.canEdit && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void saveDescription();
            }}
            noValidate
          >
            <Textarea
              label="Markdown description"
              disabled={!canEdit || edits.saving.description}
              rows={5}
              maxLength={20000}
              {...description.register("description")}
              onBlur={() => {
                if (canEdit) void saveDescription();
              }}
              error={description.formState.errors.description?.message}
            />
            <Button
              size="sm"
              variant="ghost"
              className="mt-1"
              type="submit"
              disabled={!canEdit || edits.saving.description}
            >
              Save description
            </Button>
          </form>
        )}
        <div
          aria-label="Description preview"
          className="break-words text-sm text-ink-2 [&_a]:text-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_h1]:text-h2 [&_h2]:text-h2 [&_h3]:font-semibold [&_li]:ml-4 [&_p]:mb-2 [&_pre]:overflow-x-auto [&_pre]:rounded-control [&_pre]:bg-surface-2 [&_pre]:p-3"
        >
          {shown.description ? (
            <Markdown skipHtml>{shown.description}</Markdown>
          ) : (
            <p className="text-ink-3">No description yet.</p>
          )}
        </div>
        <FieldStatus name="description" edits={edits} />
      </section>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Select
            label="Priority"
            value={shown.priority}
            disabled={!canEdit || edits.saving.priority}
            options={["LOWEST", "LOW", "MEDIUM", "HIGH", "HIGHEST"].map(
              (value) => ({
                value,
                label: value.charAt(0).toUpperCase() + value.slice(1).toLowerCase(),
              }),
            )}
            onChange={(event) =>
              void edits.save("priority", {
                priority: event.target.value as BoardTask["priority"],
              })
            }
          />
          <FieldStatus name="priority" edits={edits} />
        </div>
        <div>
          <Input
            label="Due date"
            type="date"
            value={shown.dueDate ?? ""}
            disabled={!canEdit || edits.saving.dueDate}
            onChange={(event) =>
              void edits.save("dueDate", {
                dueDate: event.target.value || null,
              })
            }
          />
          <FieldStatus name="dueDate" edits={edits} />
        </div>
      </div>
      <fieldset disabled={!canEdit || edits.saving.assigneeIds}>
        <legend className="mb-2 text-sm font-medium">Assignees</legend>
        <div className="flex flex-wrap gap-3">
          {data.project.members.map((member) => (
            <Checkbox
              key={member.id}
              label={member.name}
              checked={shown.assigneeIds.includes(member.id)}
              disabled={!canEdit || edits.saving.assigneeIds}
              onChange={(event) =>
                void edits.save("assigneeIds", {
                  assigneeIds: event.target.checked
                    ? [...task.assigneeIds, member.id]
                    : task.assigneeIds.filter((id) => id !== member.id),
                })
              }
            />
          ))}
        </div>
        <FieldStatus name="assigneeIds" edits={edits} />
      </fieldset>
      <section aria-label="Labels">
        <h3 className="mb-2 text-sm font-medium">Labels</h3>
        <div className="mb-2 flex flex-wrap gap-1">
          {shown.labels.map((name) => (
            <Badge key={name}>
              {name}
              {data.canEdit && (
                <button
                  type="button"
                  aria-label={`Remove ${name} label`}
                  disabled={!canEdit || edits.saving.labels || creating}
                  className="ml-1 rounded-xs"
                  onClick={() =>
                    void edits.save("labels", {
                      labels: task.labels.filter((item) => item !== name),
                    })
                  }
                >
                  <X size={11} />
                </button>
              )}
            </Badge>
          ))}
        </div>
        {data.canEdit && (
          <Input
            aria-label="Find or create a label"
            placeholder="Find or create a label"
            value={labelQuery}
            maxLength={32}
            disabled={!canEdit || creating || edits.saving.labels}
            className="h-8! text-sm"
            onChange={(event) => {
              setLabelQuery(event.target.value);
              setLabelError("");
            }}
          />
        )}
        {labelsLoading ? (
          <p role="status" className="mt-1 text-cap text-ink-3">
            Loading labels...
          </p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-3">
            {labels
              .filter((item) =>
                item.name
                  .toLowerCase()
                  .includes(labelQuery.trim().toLowerCase()),
              )
              .map((item) => (
                <Checkbox
                  key={item.id}
                  label={item.name}
                  checked={shown.labels.includes(item.name)}
                  disabled={!canEdit || creating || edits.saving.labels}
                  onChange={(event) =>
                    void edits.save("labels", {
                      labels: event.target.checked
                        ? [...task.labels, item.name]
                        : task.labels.filter((name) => name !== item.name),
                    })
                  }
                />
              ))}
          </div>
        )}
        {canEdit && labelQuery.trim() && !matchingLabel && (
          <Button
            size="sm"
            variant="secondary"
            className="mt-2"
            disabled={creating || edits.saving.labels}
            onClick={() => void createLabel()}
          >
            <Plus size={13} />
            Create label "{labelQuery.trim()}"
          </Button>
        )}
        {creating && (
          <p role="status" className="text-cap text-ink-3">
            Creating label...
          </p>
        )}
        {labelError && (
          <div>
            <p role="alert" className="text-sm text-negative">
              {labelError}
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setLabelRetry((value) => value + 1)}
            >
              Reload labels
            </Button>
          </div>
        )}
        <FieldStatus name="labels" edits={edits} />
      </section>
      <section aria-label="Checklist">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium">Checklist</h3>
          <span className="text-cap text-ink-3">
            {shown.checklist.filter((item) => item.done).length}/
            {shown.checklist.length} complete
          </span>
        </div>
        <div className="space-y-2">
          {shown.checklist.map((item, index) =>
            data.canEdit ? (
              <div key={item.id} className="flex items-center gap-2">
                <Checkbox
                  label=""
                  aria-label={`Complete ${item.text}`}
                  checked={item.done}
                  disabled={!canEdit || edits.saving.checklist}
                  onChange={(event) =>
                    void edits.save("checklist", {
                      checklist: task.checklist.map((value) =>
                        value.id === item.id
                          ? { ...value, done: event.target.checked }
                          : value,
                      ),
                    })
                  }
                />
                <Input
                  key={`${item.id}:${item.text}`}
                  aria-label={`Checklist item ${index + 1}`}
                  defaultValue={item.text}
                  disabled={!canEdit || edits.saving.checklist}
                  maxLength={250}
                  className="h-8! text-sm"
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      event.currentTarget.blur();
                    }
                  }}
                  onBlur={(event) => {
                    const parsed = checklistTextSchema.safeParse(
                      event.target.value,
                    );
                    if (!parsed.success) {
                      setChecklistError(parsed.error.issues[0].message);
                      return;
                    }
                    setChecklistError("");
                    if (parsed.data !== item.text)
                      void edits.save("checklist", {
                        checklist: task.checklist.map((value) =>
                          value.id === item.id
                            ? { ...value, text: parsed.data }
                            : value,
                        ),
                      });
                  }}
                />
                <IconButton
                  size="sm"
                  label={`Remove ${item.text}`}
                  icon={<Trash2 size={13} />}
                  disabled={!canEdit || edits.saving.checklist}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    void edits.save("checklist", {
                      checklist: task.checklist.filter(
                        (value) => value.id !== item.id,
                      ),
                    })
                  }
                />
              </div>
            ) : (
              <Checkbox
                key={item.id}
                label={item.text}
                checked={item.done}
                disabled
              />
            ),
          )}
        </div>
        {canEdit && (
          <form
            noValidate
            className="mt-2 flex items-start gap-1"
            onSubmit={(event) => {
              event.preventDefault();
              void addChecklistItem();
            }}
          >
            <Input
              aria-label="Add checklist item"
              placeholder="Add checklist item"
              className="h-8! text-sm"
              maxLength={250}
              disabled={edits.saving.checklist || task.checklist.length >= 100}
              {...newItem.register("text")}
              error={newItem.formState.errors.text?.message}
            />
            <Button
              type="submit"
              size="sm"
              variant="ghost"
              disabled={edits.saving.checklist || task.checklist.length >= 100}
            >
              <Plus size={13} />
              Add
            </Button>
          </form>
        )}
        <FieldStatus name="checklist" edits={edits} error={checklistError} />
      </section>
    </div>
  );
}
