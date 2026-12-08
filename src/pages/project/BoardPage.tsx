import { DndContext, DragOverlay } from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createPortal } from "react-dom";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import {
  Link,
  Outlet,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import { useForm } from "react-hook-form";
import type { UseFormReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Check,
  CheckSquare,
  GripVertical,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { AvatarGroup } from "../../components/ui/AvatarGroup";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Dropdown } from "../../components/ui/Dropdown";
import { EmptyState } from "../../components/ui/EmptyState";
import { IconButton } from "../../components/ui/IconButton";
import { Input } from "../../components/ui/Input";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import BoardLayout from "../../layout/BoardLayout";
import {
  columnSchema,
  dueState,
  taskTitleSchema,
  validBoardDate,
} from "../../services/boardApi";
import { useBoardDrag } from "../../services/useBoardDrag";
import { useBoard } from "../../services/useBoard";
import type { BoardColumn, BoardData, BoardTask } from "../../types/board";

const message = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "Could not save the change. Try again.";
const dateLabel = (date: string) =>
  !validBoardDate(date)
    ? "No due date"
    : new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
      }).format(new Date(`${date}T12:00:00`));
const fieldKey = (id: string) =>
  `titles.${encodeURIComponent(id).replaceAll(".", "%2E")}` as const;

export default function BoardPage() {
  const { projectId = "" } = useParams();
  const board = useBoard(projectId);
  const [editing, setEditing] = useState<BoardColumn | "new" | null>(null);
  const [dialogProject, setDialogProject] = useState("");
  const [deleting, setDeleting] = useState<BoardColumn | null>(null);
  const [destination, setDestination] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const quick = useForm<{ titles: Record<string, string> }>({
    defaultValues: { titles: {} },
    mode: "onChange",
  });
  const columnForm = useForm<{ name: string }>({
    resolver: zodResolver(columnSchema),
    defaultValues: { name: "" },
  });
  const { data } = board;
  const drag = useBoardDrag(board);
  const { dragging } = drag;
  useEffect(() => {
    document.title = `${data?.project.name ?? "Project"} · Board · Taskline`;
  }, [data?.project.name]);
  function editColumn(column: BoardColumn | "new") {
    setDialogProject(projectId);
    columnForm.reset({ name: column === "new" ? "" : column.name });
    setEditing(column);
  }
  async function saveColumn(values: { name: string }) {
    try {
      await board.changeColumn(editing === "new" ? null : editing, values.name);
      setEditing(null);
    } catch (error) {
      columnForm.setError("root", { message: message(error) });
    }
  }
  async function addTask(columnId: string) {
    const field = fieldKey(columnId);
    if (!(await quick.trigger(field))) return;
    const title = quick.getValues(field);
    quick.setValue(field, "");
    try {
      await board.addTask(columnId, title);
    } catch (error) {
      if (!quick.getValues(field)) quick.setValue(field, title);
      quick.setError(field, { message: message(error) });
    }
  }
  return (
    <DndContext
      sensors={drag.sensors}
      collisionDetection={drag.collisions}
      autoScroll={{
        threshold: { x: 0.15, y: 0.15 },
        acceleration: 10,
        canScroll: (element) =>
          element instanceof HTMLElement &&
          element.dataset.testid === "board-scroll",
      }}
      onDragStart={drag.start}
      onDragCancel={drag.cancel}
      onDragEnd={drag.drop}
      accessibility={{
        screenReaderInstructions: {
          draggable:
            "Press Space to pick up. Use arrow keys to move within or between columns. Press Space to drop, or Escape to cancel.",
        },
      }}
    >
      <BoardLayout data={data}>
        {board.loading ? (
          <div
            role="status"
            aria-label="Loading board"
            className="flex gap-3 overflow-hidden p-8"
          >
            <Skeleton className="h-96 w-[272px] shrink-0" />
            <Skeleton className="h-96 w-[272px] shrink-0" />
          </div>
        ) : !data ? (
          <EmptyState
            title="Could not load board"
            description={board.error}
            action={<Button onClick={board.reload}>Retry</Button>}
          />
        ) : (
          <>
            <div
              role="region"
              aria-label="Project board"
              tabIndex={0}
              className="flex min-h-0 min-w-0 flex-1 items-start gap-3 overflow-auto overscroll-contain px-4 pt-5 pb-8 sm:px-8"
              data-testid="board-scroll"
            >
              <SortableContext
                items={data.columns.map((column) => column.id)}
                strategy={horizontalListSortingStrategy}
              >
                {data.columns.map((column, index) => (
                  <Column
                    key={column.id}
                    column={column}
                    index={index}
                    data={data}
                    board={board}
                    quick={quick}
                    editColumn={editColumn}
                    addTask={addTask}
                    onDelete={(column) => {
                      setDialogProject(projectId);
                      setDeleting(column);
                      setDestination("");
                      setDeleteError("");
                    }}
                  />
                ))}
              </SortableContext>
              {data.canEdit && (
                <Button
                  variant="ghost"
                  className="min-w-32 justify-start! text-ink-3!"
                  disabled={board.columnBusy}
                  onClick={() => editColumn("new")}
                >
                  <Plus size={16} />
                  Add column
                </Button>
              )}
              {!data.columns.length && !data.canEdit && (
                <EmptyState
                  title="No columns yet"
                  description="A project editor can add columns and tasks."
                />
              )}
            </div>
            <ColumnDialog
              editing={editing}
              dialogProject={dialogProject}
              projectId={projectId}
              data={data}
              board={board}
              setEditing={setEditing}
              columnForm={columnForm}
              saveColumn={saveColumn}
            />
            <DeleteColumnDialog
              deleting={deleting}
              dialogProject={dialogProject}
              projectId={projectId}
              data={data}
              board={board}
              setDeleting={setDeleting}
              destination={destination}
              setDestination={setDestination}
              deleteError={deleteError}
              setDeleteError={setDeleteError}
            />
          </>
        )}
      </BoardLayout>
      <Outlet context={board} />
      {createPortal(
        <DragOverlay dropAnimation={null}>
          {dragging && data && dragging.projectId === data.project.id && (
            <div
              style={{ width: dragging.width, height: dragging.height }}
              className="pointer-events-none"
              aria-hidden="true"
            >
              {dragging.kind === "task" ? (
                <TaskCardContent
                  task={data.tasks.find((task) => task.id === dragging.id)!}
                  column={data.columns.find(
                    (column) =>
                      column.id ===
                      data.tasks.find((task) => task.id === dragging.id)
                        ?.columnId,
                  )!}
                  overlay
                  data={data}
                  board={board}
                />
              ) : (
                <section
                  style={{ height: dragging.height }}
                  className="overflow-hidden rounded-card border border-line bg-surface-2"
                >
                  <header className="flex h-11 items-center px-3 text-sm font-semibold">
                    {
                      data.columns.find((column) => column.id === dragging.id)
                        ?.name
                    }
                  </header>
                  {data.tasks
                    .filter((task) => task.columnId === dragging.id)
                    .map((task) => (
                      <div key={task.id} className="px-2 pb-2">
                        <TaskCardContent
                          task={task}
                          column={data.columns.find(
                            (column) => column.id === task.columnId,
                          )!}
                          overlay
                          data={data}
                          board={board}
                        />
                      </div>
                    ))}
                </section>
              )}
            </div>
          )}
        </DragOverlay>,
        document.body,
      )}
    </DndContext>
  );
}

type BoardState = ReturnType<typeof useBoard>;
type QuickForm = UseFormReturn<{ titles: Record<string, string> }>;
function TaskCardContent({
  task,
  column,
  data,
  board,
  handle,
  overlay = false,
}: {
  overlay?: boolean;
  handle?: ReactNode;
  task: BoardTask;
  column: BoardColumn;
  data: BoardData;
  board: BoardState;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const taskUrl = `/projects/${encodeURIComponent(task.projectId)}/tasks/${encodeURIComponent(task.reference)}`;
  const taskState = {
    taskReturnTo: location.pathname + location.search + location.hash,
  };
  const pending = board.pendingTasks.includes(task.id);
  const due = dueState(task, column);
  return (
    <article
      key={task.id}
      aria-label={`${task.reference}: ${task.title}`}
      aria-busy={pending}
      onClick={(event) => {
        if (
          event.defaultPrevented ||
          !event.currentTarget.contains(event.target as Node)
        )
          return;
        if (
          !overlay &&
          !(event.target as HTMLElement).closest(
            "button,a,input,textarea,select",
          )
        )
          navigate(taskUrl, { state: taskState });
      }}
      className="rounded-control border border-line bg-surface p-3 shadow-card transition-shadow hover:shadow-raised"
    >
      <div className="flex items-center justify-between gap-2">
        {overlay ? (
          <span className="inline-flex size-8 shrink-0 items-center justify-center">
            <GripVertical size={14} />
          </span>
        ) : (
          handle
        )}
        <span className="font-mono text-[11px] text-ink-3">
          {task.reference}
        </span>
        <Badge variant={task.priority}>
          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
        </Badge>
      </div>
      <h3 className="mt-2! mb-0! text-[13.5px]! leading-5! font-medium">
        {overlay ? (
          task.title
        ) : (
          <Link
            to={taskUrl}
            state={taskState}
            data-task-card-id={task.id}
            className="rounded-xs hover:text-primary focus-visible:outline-2"
          >
            {task.title}
          </Link>
        )}
      </h3>
      <div className="mt-2 flex flex-wrap gap-1">
        {task.labels.map((label) => (
          <Badge
            key={label}
            variant={
              label === "Bug"
                ? "danger"
                : label === "Design"
                  ? "in-review"
                  : label === "Frontend"
                    ? "info"
                    : "neutral"
            }
          >
            {label}
          </Badge>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
        {task.dueDate && (
          <time
            dateTime={task.dueDate}
            aria-label={`${due === "overdue" ? "Overdue" : due === "today" ? "Due today" : "Due"}: ${dateLabel(task.dueDate)}`}
            className={
              due === "overdue"
                ? "rounded-sm bg-negative-soft px-1 text-negative"
                : due === "today"
                  ? "rounded-sm bg-warning-soft px-1 font-semibold text-warning"
                  : ""
            }
          >
            {due === "overdue"
              ? "Overdue · "
              : due === "today"
                ? "Today · "
                : ""}
            {dateLabel(task.dueDate)}
          </time>
        )}
        {task.checklist.length > 0 && (
          <span
            role="progressbar"
            aria-label={`${task.reference} checklist`}
            aria-valuemin={0}
            aria-valuemax={task.checklist.length}
            aria-valuenow={task.checklist.filter((item) => item.done).length}
            className="inline-flex items-center gap-1"
          >
            <CheckSquare size={13} />
            {task.checklist.filter((item) => item.done).length}/
            {task.checklist.length}
          </span>
        )}
        <span className="flex-1" />
        <AvatarGroup
          users={data.project.members
            .filter((member) => task.assigneeIds.includes(member.id))
            .map((member) => ({
              ...member,
              src: member.avatarUrl ?? undefined,
            }))}
          size="sm"
          max={3}
        />
      </div>
      {pending && (
        <span role="status" className="mt-2 block text-cap text-ink-3">
          Saving…
        </span>
      )}
      {data.canEdit && !pending && (
        <div className="mt-1 flex justify-end">
          {overlay ? (
            <span className="inline-flex size-8 items-center justify-center">
              <MoreHorizontal size={13} />
            </span>
          ) : (
            <Dropdown
              trigger={
                <IconButton
                  size="sm"
                  disabled={board.columnBusy}
                  icon={<MoreHorizontal size={13} />}
                  label={`Move ${task.reference}`}
                />
              }
              items={data.columns.map((target) => ({
                id: target.id,
                label: `Move to ${target.name}`,
                disabled: target.id === column.id,
                onSelect: () => {
                  void board
                    .moveTask(task.id, target.id)
                    .catch((error) => toast.error(message(error)));
                },
              }))}
            />
          )}
        </div>
      )}
    </article>
  );
}
function TaskCard(props: {
  task: BoardTask;
  column: BoardColumn;
  data: BoardData;
  board: BoardState;
}) {
  const { task, data, board } = props;
  const disabled =
    !data.canEdit || board.columnBusy || board.pendingTasks.length > 0;
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    attributes,
    listeners,
  } = useSortable({
    id: task.id,
    data: { kind: "task", columnId: task.columnId, projectId: data.project.id },
    disabled,
  });
  return (
    <div
      ref={(node) => {
        setNodeRef(node);
        setActivatorNodeRef(node?.querySelector("button") ?? null);
      }}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
        opacity: isDragging ? 0 : undefined,
      }}
    >
      <TaskCardContent
        {...props}
        handle={
          data.canEdit ? (
            <IconButton
              size="sm"
              icon={<GripVertical size={14} />}
              label={`Drag ${task.reference}`}
              data-drag-id={task.id}
              data-board-project={data.project.id}
              className="touch-none cursor-grab"
              disabled={disabled}
              {...attributes}
              {...listeners}
            />
          ) : undefined
        }
      />
    </div>
  );
}
function Column({
  column,
  index,
  data,
  board,
  quick,
  editColumn,
  addTask,
  onDelete,
}: {
  column: BoardColumn;
  index: number;
  data: BoardData;
  board: BoardState;
  quick: QuickForm;
  editColumn: (column: BoardColumn | "new") => void;
  addTask: (columnId: string) => Promise<void>;
  onDelete: (column: BoardColumn) => void;
}) {
  const disabled =
    !data.canEdit || board.columnBusy || board.pendingTasks.length > 0;
  const {
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    attributes,
    listeners,
  } = useSortable({
    id: column.id,
    data: { kind: "column", projectId: data.project.id },
    disabled,
  });
  return (
    <section
      ref={(node) => {
        setNodeRef(node);
        setActivatorNodeRef(node?.querySelector("button") ?? null);
      }}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
        opacity: isDragging ? 0 : undefined,
      }}
      aria-label={column.name}
      className="flex w-[272px] shrink-0 flex-col rounded-card border border-line bg-surface-2"
    >
      <header className="flex h-11 items-center gap-2 pr-1.5 pl-3">
        {data.canEdit && (
          <IconButton
            size="sm"
            icon={<GripVertical size={14} />}
            label={`Drag ${column.name} column`}
            data-drag-id={column.id}
            data-board-project={data.project.id}
            className="touch-none cursor-grab"
            disabled={disabled}
            {...attributes}
            {...listeners}
          />
        )}
        <span
          className={`size-2 rounded-full ${["bg-ink-3", "bg-info", "bg-violet", "bg-positive"][index % 4]}`}
        />
        <h2 className="m-0! text-sm! font-semibold">{column.name}</h2>
        <Badge>
          {data.tasks.filter((task) => task.columnId === column.id).length}
        </Badge>
        {column.isDone && (
          <span className="inline-flex items-center gap-0.5 text-[10px] text-positive">
            <Check size={12} />
            Done column
          </span>
        )}
        <span className="flex-1" />
        {data.canEdit && (
          <Dropdown
            trigger={
              <IconButton
                size="sm"
                disabled={board.columnBusy}
                icon={<MoreHorizontal size={16} />}
                label={`Actions for ${column.name}`}
              />
            }
            items={[
              {
                id: "rename",
                label: "Rename column",
                onSelect: () => editColumn(column),
              },
              {
                id: "delete",
                label: "Delete column",
                danger: true,
                onSelect: () => {
                  onDelete(column);
                },
              },
            ]}
          />
        )}
      </header>
      <SortableContext
        items={data.tasks
          .filter((task) => task.columnId === column.id)
          .map((task) => task.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex min-h-6 flex-col gap-2 px-2 pb-2">
          {data.tasks
            .filter((task) => task.columnId === column.id)
            .map((task) => {
              return (
                <TaskCard
                  key={task.id}
                  task={task}
                  column={column}
                  data={data}
                  board={board}
                />
              );
            })}
        </div>
      </SortableContext>
      {data.canEdit && (
        <form
          aria-label={`Add task to ${column.name}`}
          className="px-2 pb-2"
          onSubmit={(event) => {
            event.preventDefault();
            void addTask(column.id);
          }}
          noValidate
        >
          <Input
            aria-label={`Add a task to ${column.name}`}
            placeholder="Add a task… (Enter)"
            className="h-8! bg-transparent! text-sm"
            maxLength={250}
            disabled={board.columnBusy}
            {...quick.register(fieldKey(column.id), {
              validate: (value) => {
                const result = taskTitleSchema.safeParse(value ?? "");
                return result.success || result.error.issues[0].message;
              },
            })}
            error={
              quick.formState.errors.titles?.[
                encodeURIComponent(column.id).replaceAll(".", "%2E")
              ]?.message
            }
          />
        </form>
      )}
    </section>
  );
}

function ColumnDialog({
  editing,
  dialogProject,
  projectId,
  data,
  board,
  setEditing,
  columnForm,
  saveColumn,
}: {
  editing: BoardColumn | "new" | null;
  dialogProject: string;
  projectId: string;
  data: BoardData;
  board: BoardState;
  setEditing: (value: BoardColumn | "new" | null) => void;
  columnForm: UseFormReturn<{ name: string }>;
  saveColumn: (values: { name: string }) => Promise<void>;
}) {
  return (
    <Modal
      open={editing !== null && dialogProject === projectId && data.canEdit}
      onOpenChange={(open) => {
        if (!open && !board.columnBusy) setEditing(null);
      }}
      title={editing === "new" ? "Add column" : "Rename column"}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={board.columnBusy}
            onClick={() => setEditing(null)}
          >
            Cancel
          </Button>
          <Button type="submit" form="board-column" loading={board.columnBusy}>
            {editing === "new" ? "Add column" : "Save name"}
          </Button>
        </>
      }
    >
      <form
        id="board-column"
        onSubmit={columnForm.handleSubmit(saveColumn)}
        noValidate
      >
        <Input
          autoFocus
          label="Column name"
          maxLength={60}
          disabled={board.columnBusy}
          {...columnForm.register("name")}
          error={columnForm.formState.errors.name?.message}
        />
        {columnForm.formState.errors.root && (
          <p role="alert" className="mt-3 text-sm text-negative">
            {columnForm.formState.errors.root.message}
          </p>
        )}
      </form>
    </Modal>
  );
}
function DeleteColumnDialog({
  deleting,
  dialogProject,
  projectId,
  data,
  board,
  setDeleting,
  destination,
  setDestination,
  deleteError,
  setDeleteError,
}: {
  deleting: BoardColumn | null;
  dialogProject: string;
  projectId: string;
  data: BoardData;
  board: BoardState;
  setDeleting: (value: BoardColumn | null) => void;
  destination: string;
  setDestination: (value: string) => void;
  deleteError: string;
  setDeleteError: (value: string) => void;
}) {
  const deletionTasks = data.tasks.filter(
    (task) => task.columnId === deleting?.id,
  );
  const destinations = data.columns.filter(
    (column) => column.id !== deleting?.id,
  );
  return (
    <Modal
      open={deleting !== null && dialogProject === projectId && data.canEdit}
      onOpenChange={(open) => {
        if (!open && !board.columnBusy) setDeleting(null);
      }}
      title={`Delete ${deleting?.name ?? "column"}?`}
      description={
        deletionTasks.length
          ? `This column contains ${deletionTasks.length} tasks. Choose where to move them before deleting it.`
          : "Delete this empty column?"
      }
      footer={
        <>
          <Button
            variant="secondary"
            disabled={board.columnBusy}
            onClick={() => setDeleting(null)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="delete-board-column"
            loading={board.columnBusy}
            disabled={
              board.pendingTasks.length > 0 ||
              (deletionTasks.length > 0 && !destination)
            }
          >
            Delete column
          </Button>
        </>
      }
    >
      <form
        id="delete-board-column"
        onSubmit={(event) => {
          event.preventDefault();
          if (deleting)
            void board
              .removeColumn(deleting.id, destination)
              .then(() => setDeleting(null))
              .catch((error) =>
                setDeleteError(
                  `${message(error)} Confirmed task moves have been kept; review the board before retrying.`,
                ),
              );
        }}
      >
        {deletionTasks.length > 0 && (
          <Select
            label="Move tasks to"
            placeholder="Choose a column"
            value={destination}
            disabled={board.columnBusy}
            onChange={(event) => setDestination(event.target.value)}
            options={destinations.map((column) => ({
              value: column.id,
              label: column.name,
            }))}
          />
        )}
        {deletionTasks.length > 0 && !destinations.length && (
          <p role="alert" className="mt-3 text-sm text-negative">
            Create another column before deleting this one.
          </p>
        )}
        {board.pendingTasks.length > 0 && (
          <p role="status" className="mt-3 text-sm text-ink-3">
            Wait for task changes to finish.
          </p>
        )}
        {deleteError && (
          <p role="alert" className="mt-3 text-sm text-negative">
            {deleteError}
          </p>
        )}
      </form>
    </Modal>
  );
}
