import { zodResolver } from "@hookform/resolvers/zod";
import {
  Download,
  FileArchive,
  FileText,
  Paperclip,
  Upload,
} from "../../assets/icons";
import { useEffect, useId, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { downloadTaskAttachment } from "../../apis/task-discussion/taskDiscussionApi";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { Modal } from "../../components/ui/Modal";
import { Select } from "../../components/ui/Select";
import { Skeleton } from "../../components/ui/Skeleton";
import { Textarea } from "../../components/ui/Textarea";
import { useTaskDiscussion } from "../../hooks/task-discussion/useTaskDiscussion";
import { FILE_LIMIT_MB } from "../../schemas/common/fileSchema";
import { attachmentAccept } from "../../schemas/task-discussion/attachmentSchema";
import { COMMENT_MAX_LENGTH, commentSchema } from "../../schemas/task-discussion/commentSchema";
import {
  changeMentionDraft,
  insertMention,
  mentionQuery,
  parseMentions,
  serializeMentions,
} from "../../services/task-discussion/taskMentions";
import type { WorkspaceMember } from "../../types/api/apiTypes";
import type { AttachmentRowProps, CommentComposerProps, CommentFormValues, MentionTextProps, TaskDiscussionProps } from "../../types/taskDiscussion";

export default function TaskDiscussion({
  taskId,
  board,
}: TaskDiscussionProps) {
  const thread = useTaskDiscussion(taskId),
    data = board.data!;
  const [filter, setFilter] = useState("all"),
    [editing, setEditing] = useState<string | null>(null),
    [deleting, setDeleting] = useState<string | null>(null),
    [deleteError, setDeleteError] = useState(""),
    [dragOver, setDragOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const writable = !data.project.archived,
    canUpload = data.canEdit && writable && !!thread.userId;
  const member = (id: string) =>
    data.project.members.find((item) => item.id === id) ?? {
      id,
      name: "Former member",
      avatarUrl: null,
    };
  const timeline = [
    ...(filter !== "activity"
      ? thread.comments.map((comment) => ({
          id: comment.id,
          date: comment.createdAt,
          comment,
          activity: null,
        }))
      : []),
    ...(filter !== "comments"
      ? thread.activity.map((activity) => ({
          id: activity.id,
          date: activity.createdAt,
          comment: null,
          activity,
        }))
      : []),
  ].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  async function remove() {
    if (!deleting) return;
    setDeleteError("");
    try {
      if (await thread.change(deleting, null, thread.userId)) setDeleting(null);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Could not delete comment.",
      );
    }
  }
  return (
    <div className="space-y-6 border-t border-line pt-5">
      <section
        aria-label="Attachments"
        onDragOver={(event) => {
          event.preventDefault();
          if (canUpload && !thread.uploading) setDragOver(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node))
            setDragOver(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          if (canUpload && !thread.uploading)
            void thread.upload(Array.from(event.dataTransfer.files));
        }}
        className={`rounded-control border p-3 ${dragOver ? "border-primary bg-gold/10" : "border-line"}`}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Paperclip size={15} />
            Attachments
          </h3>
          {canUpload && (
            <Button
              size="sm"
              variant="secondary"
              disabled={thread.uploading}
              onClick={() => input.current?.click()}
            >
              <Upload size={14} />
              Upload files
            </Button>
          )}
        </div>
        {canUpload && (
          <>
            <input
              ref={input}
              aria-label="Choose attachments"
              type="file"
              multiple
              accept={attachmentAccept}
              className="sr-only"
              disabled={thread.uploading}
              onChange={(event) => {
                const files = Array.from(event.target.files ?? []);
                event.target.value = "";
                if (files.length) void thread.upload(files);
              }}
            />
            <p className="mt-2 text-cap text-ink-3">
              Drop files here or use Upload files. Images, PDF, Office documents
              and ZIP, up to {FILE_LIMIT_MB} MB each.
            </p>
          </>
        )}
        {!canUpload && (
          <p className="mt-2 text-cap text-ink-3">
            {writable
              ? "Viewers can comment and download attachments. Uploads are unavailable."
              : "Archived projects are read-only."}
          </p>
        )}
        <ul className="mt-3 space-y-2">
          {thread.attachments.map((item) => (
            <AttachmentRow key={item.id} attachment={item} />
          ))}
        </ul>
        {!thread.loading && !thread.attachments.length && (
          <p className="mt-2 text-sm text-ink-3">No attachments yet.</p>
        )}
        {thread.uploads.map((upload, index) => (
          <div key={index} className="mt-2 text-sm">
            <p className="break-all">{upload.name}</p>
            {upload.error ? (
              <>
                <p role="alert" className="text-negative">
                  {upload.error}
                </p>
                {canUpload && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={thread.uploading}
                    onClick={() => void thread.upload([upload.file])}
                  >
                    Retry {upload.name}
                  </Button>
                )}
              </>
            ) : (
              <>
                <progress
                  aria-label={`Upload ${upload.name}`}
                  max={100}
                  value={upload.percent ?? undefined}
                  className="h-2 w-full accent-primary"
                />
                <p role="status" className="text-cap text-ink-3">
                  {upload.percent === null
                    ? "Validating file..."
                    : upload.percent === 100
                      ? thread.uploading
                        ? "Finishing upload..."
                        : "Uploaded"
                      : `Uploading ${upload.percent}%`}
                </p>
              </>
            )}
          </div>
        ))}
      </section>
      <section aria-label="Comments and activity">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Comments and activity</h3>
          <Select
            aria-label="Show task history"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            options={[
              { value: "all", label: "All" },
              { value: "comments", label: "Comments" },
              { value: "activity", label: "Activity" },
            ]}
          />
        </div>
        {thread.loading && (
          <div role="status" aria-label="Loading discussion">
            <Skeleton className="h-20 w-full" />
          </div>
        )}
        {thread.error && (
          <div className="mb-3">
            <p role="alert" className="text-sm text-negative">
              {thread.error}
            </p>
            <Button variant="ghost" size="sm" onClick={thread.refresh}>
              Retry discussion
            </Button>
          </div>
        )}
        <ol className="space-y-4">
          {timeline.map((entry) =>
            entry.comment ? (
              <li
                key={"comment-" + entry.id}
                className="flex gap-2.5"
                aria-label={`Comment by ${member(entry.comment.authorId).name}`}
              >
                <Avatar
                  name={member(entry.comment.authorId).name}
                  src={member(entry.comment.authorId).avatarUrl ?? undefined}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-cap">
                    <span className="font-semibold text-ink">
                      {member(entry.comment.authorId).name}
                    </span>
                    <time dateTime={entry.date} className="text-ink-3">
                      {new Date(entry.date).toLocaleString()}
                    </time>
                    {entry.comment.editedAt && (
                      <span className="text-ink-3">Edited</span>
                    )}
                    {entry.id.startsWith("pending-") && (
                      <span role="status">Sending...</span>
                    )}
                  </div>
                  {editing === entry.id ? (
                    <CommentComposer
                      key={entry.id}
                      initialBody={entry.comment.body}
                      members={data.project.members}
                      label="Edit comment"
                      pending={thread.pending.includes(entry.id)}
                      submit={(body) =>
                        thread.change(entry.id, body, thread.userId)
                      }
                      onDone={() => setEditing(null)}
                      onCancel={() => setEditing(null)}
                    />
                  ) : (
                    <MentionText body={entry.comment.body} />
                  )}
                  {writable &&
                    entry.comment.authorId === thread.userId &&
                    !entry.id.startsWith("pending-") &&
                    editing !== entry.id && (
                      <div className="mt-1 flex gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={thread.pending.includes(entry.id)}
                          onClick={() => setEditing(entry.id)}
                        >
                          Edit comment
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={thread.pending.includes(entry.id)}
                          onClick={() => {
                            setDeleting(entry.id);
                            setDeleteError("");
                          }}
                        >
                          Delete comment
                        </Button>
                      </div>
                    )}
                </div>
              </li>
            ) : (
              <li
                key={"activity-" + entry.id}
                className="flex gap-2 text-cap text-ink-3"
              >
                <span className="mt-1 size-1.5 shrink-0 rounded-full bg-ink-3" />
                <p>
                  <span className="font-medium">
                    {member(entry.activity!.actorId).name}
                  </span>{" "}
                  {entry.activity!.message}{" "}
                  <time dateTime={entry.date}>
                    {new Date(entry.date).toLocaleString()}
                  </time>
                </p>
              </li>
            ),
          )}
        </ol>
        {!thread.loading && !thread.error && !timeline.length && (
          <p className="text-sm text-ink-3">
            {filter === "activity"
              ? "No activity yet."
              : filter === "comments"
                ? "No comments yet."
                : "No comments or activity yet."}
          </p>
        )}
        {writable && thread.userId && (
          <div className="mt-5">
            <CommentComposer
              members={data.project.members}
              label="Add a comment"
              pending={thread.pending.includes("new")}
              submit={(body) => thread.change("new", body, thread.userId)}
            />
          </div>
        )}
      </section>
      <Modal
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open && !thread.pending.includes(deleting ?? ""))
            setDeleting(null);
        }}
        title="Delete comment"
        description="This comment will be permanently removed."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              disabled={thread.pending.includes(deleting ?? "")}
              onClick={() => setDeleting(null)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={thread.pending.includes(deleting ?? "")}
              onClick={() => void remove()}
            >
              {thread.pending.includes(deleting ?? "")
                ? "Deleting..."
                : "Confirm delete"}
            </Button>
          </>
        }
      >
        {deleteError && (
          <p role="alert" className="text-negative">
            {deleteError}
          </p>
        )}
      </Modal>
    </div>
  );
}
function MentionText({ body }: MentionTextProps) {
  const draft = parseMentions(body);
  return (
    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-ink-2">
      {draft.mentions.map((item, index) => {
        const before = draft.text.slice(
          index ? draft.mentions[index - 1].end : 0,
          item.start,
        );
        return (
          <span key={index}>
            {before}
            <mark className="rounded-xs bg-gold/20 px-0.5 text-ink">
              @{item.name}
            </mark>
          </span>
        );
      })}
      {draft.text.slice(draft.mentions.at(-1)?.end ?? 0)}
    </p>
  );
}
function CommentComposer({
  initialBody = "",
  members,
  label,
  pending,
  submit,
  onDone,
  onCancel,
}: CommentComposerProps) {
  const [draft, setDraft] = useState(() => parseMentions(initialBody)),
    [caret, setCaret] = useState(0),
    [dismissed, setDismissed] = useState(false),
    [active, setActive] = useState(0);
  const input = useRef<HTMLTextAreaElement | null>(null),
    listId = useId();
  const form = useForm<CommentFormValues>({
      resolver: zodResolver(commentSchema),
      defaultValues: { body: draft.text },
    }),
    registration = form.register("body");
  const candidate = mentionQuery(draft.text, caret);
  const query =
      candidate &&
      !draft.mentions.some((item) => item.start === candidate.start)
        ? candidate
        : null,
    matches =
      query && !dismissed
        ? members.filter((member) =>
            member.name.toLowerCase().includes(query.query.toLowerCase()),
          )
        : [],
    open = !!query && !dismissed;
  function select(member: WorkspaceMember) {
    if (!query) return;
    const next = insertMention(draft, query, member);
    setDraft(next.draft);
    form.setValue("body", next.draft.text, { shouldDirty: true });
    setCaret(next.caret);
    setDismissed(true);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.setSelectionRange(next.caret, next.caret);
    });
  }
  const send = form.handleSubmit(async (values) => {
    try {
      const serialized = serializeMentions(draft);
      const body = serialized === draft.text
        ? values.body
        : commentSchema.parse({ body: serialized }).body;
      if (await submit(body)) {
        if (onDone) onDone();
        else {
          setDraft({ text: "", mentions: [] });
          form.reset({ body: "" });
          setDismissed(true);
        }
      }
    } catch (error) {
      form.setError("root", {
        message:
          error instanceof Error
            ? error.message
            : "Could not save the comment. Try again.",
      });
    }
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
      noValidate
      className="space-y-2"
    >
      <Textarea
        {...registration}
        ref={(node) => {
          registration.ref(node);
          input.current = node;
        }}
        label={label}
        value={draft.text}
        disabled={pending}
        maxLength={COMMENT_MAX_LENGTH}
        rows={3}
        helperText="Type @ to mention a project member."
        error={form.formState.errors.body?.message}
        role="combobox"
        aria-haspopup="listbox"
        aria-autocomplete="list"
        aria-controls={open ? listId : undefined}
        aria-expanded={open}
        aria-activedescendant={
          open && matches.length
            ? `${listId}-${Math.min(active, matches.length - 1)}`
            : undefined
        }
        onChange={(event) => {
          void registration.onChange(event);
          setDraft(changeMentionDraft(draft, event.target.value));
          setCaret(event.target.selectionStart);
          setActive(0);
          setDismissed(false);
          form.clearErrors("root");
        }}
        onClick={(event) => {
          setCaret(event.currentTarget.selectionStart);
          setDismissed(false);
        }}
        onKeyUp={(event) => {
          if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
            setCaret(event.currentTarget.selectionStart);
            setActive(0);
            setDismissed(false);
          }
        }}
        onKeyDown={(event) => {
          if (!open) return;
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setDismissed(true);
          } else if (
            matches.length &&
            ["ArrowDown", "ArrowUp", "Enter", "Tab"].includes(event.key)
          ) {
            event.preventDefault();
            if (event.key === "Enter" || event.key === "Tab")
              select(matches[Math.min(active, matches.length - 1)]);
            else
              setActive(
                (active +
                  (event.key === "ArrowDown" ? 1 : -1) +
                  matches.length) %
                  matches.length,
              );
          }
        }}
      />
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Project members"
          className="max-h-40 overflow-y-auto rounded-control border border-line bg-surface p-1 shadow-menu"
        >
          {matches.map((member, index) => (
            <div
              key={member.id}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === Math.min(active, matches.length - 1)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(member)}
              className={`cursor-pointer rounded-control px-2 py-1.5 text-sm ${index === Math.min(active, matches.length - 1) ? "bg-surface-2 text-ink" : "text-ink-2"}`}
            >
              {member.name}
            </div>
          ))}
          {!matches.length && (
            <p className="px-2 py-1 text-sm text-ink-3">
              No matching project members.
            </p>
          )}
        </div>
      )}
      {form.formState.errors.root && (
        <p role="alert" className="text-sm text-negative">
          {form.formState.errors.root.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={pending}>
          {pending
            ? "Saving comment..."
            : initialBody
              ? "Save comment"
              : "Post comment"}
        </Button>
        {onCancel && (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={onCancel}
          >
            Cancel edit
          </Button>
        )}
      </div>
    </form>
  );
}
function AttachmentRow({ attachment }: AttachmentRowProps) {
  const [url, setUrl] = useState(""),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [downloading, setDownloading] = useState(false),
    [previewVisible, setPreviewVisible] = useState(false);
  const row = useRef<HTMLLIElement>(null);
  const image = attachment.mimeType.startsWith("image/"),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!image || !row.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setPreviewVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(row.current);
    return () => observer.disconnect();
  }, [image]);
  useEffect(() => {
    if (!image || !previewVisible) return;
    const controller = new AbortController();
    let objectUrl = "";
    void downloadTaskAttachment(attachment.id, controller.signal)
      .then((blob) => {
        if (!controller.signal.aborted) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
          setError("");
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setError(
            error instanceof Error ? error.message : "Could not load image.",
          );
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attachment.id, image, retry, previewVisible]);
  async function download() {
    if (downloading) return;
    setDownloading(true);
    setError("");
    let objectUrl = "";
    try {
      const blob = await downloadTaskAttachment(attachment.id);
      if (!mounted.current) return;
      objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = attachment.name;
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      if (mounted.current)
        setError(error instanceof Error ? error.message : "Download failed.");
    } finally {
      if (objectUrl)
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      if (mounted.current) setDownloading(false);
    }
  }
  return (
    <li ref={row} className="flex items-start gap-2 rounded-control bg-surface-2 p-2">
      {image && url ? (
        <img
          src={url}
          alt={`Preview of ${attachment.name}`}
          className="size-12 shrink-0 rounded-control object-cover"
          onError={() => setError("Could not display this image.")}
        />
      ) : attachment.mimeType === "application/zip" ? (
        <FileArchive aria-hidden className="size-8 shrink-0 text-ink-3" />
      ) : (
        <FileText aria-hidden className="size-8 shrink-0 text-ink-3" />
      )}
      <div className="min-w-0 flex-1">
        <p className="break-all text-sm text-ink">{attachment.name}</p>
        <p className="text-cap text-ink-3">
          {Math.max(1, Math.round(attachment.size / 1024))} KB
        </p>
        {image && !previewVisible && <Button size="sm" variant="ghost" onClick={() => setPreviewVisible(true)}>Load preview</Button>}
        {error && (
          <>
            <p role="alert" className="text-cap text-negative">
              {error}
            </p>
            {image && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRetry((value) => value + 1)}
              >
                Retry preview
              </Button>
            )}
          </>
        )}
      </div>
      <Button
        size="sm"
        variant="ghost"
        aria-label={`Download ${attachment.name}`}
        disabled={downloading}
        onClick={() => void download()}
      >
        <Download size={14} />
        {downloading ? "Downloading..." : "Download"}
      </Button>
    </li>
  );
}
