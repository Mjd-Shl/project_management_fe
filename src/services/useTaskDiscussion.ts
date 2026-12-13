import { useEffect, useRef, useState } from "react";
import {
  createComment,
  editComment,
  deleteComment,
  loadTaskDiscussion,
  discussionUser,
  uploadTaskAttachment,
} from "./taskDiscussionApi";
import type {
  TaskComment,
  TaskAttachment,
  TaskActivity,
} from "./taskDiscussionApi";
import { commentSchema } from "./taskMentions";
import { validateAttachment } from "./taskAttachments";
type State = {
  comments: TaskComment[];
  attachments: TaskAttachment[];
  activity: TaskActivity[];
  userId: string;
  loading: boolean;
  error: string;
  pending: string[];
  uploading: boolean;
  uploads: {
    name: string;
    percent: number | null;
    error?: string;
    file: File;
  }[];
};
const initial: State = {
  comments: [],
  attachments: [],
  activity: [],
  userId: "",
  loading: true,
  error: "",
  pending: [],
  uploading: false,
  uploads: [],
};
export function useTaskDiscussion(taskId: string) {
  const [state, setState] = useState<State>(initial),
    owner = useRef(""),
    version = useRef(0),
    revision = useRef(0),
    locks = useRef(new Set<string>()),
    reload = useRef<() => void>(() => {}),
    uploadController = useRef<AbortController | null>(null);
  const update = (change: (value: State) => State) => setState(change);
  useEffect(() => {
    owner.current = taskId;
    const generation = ++version.current;
    revision.current = 0;
    locks.current.clear();
    setState(initial);
    const controller = new AbortController();
    let fetching = false,
      again = false;
    let userRequest: ReturnType<typeof discussionUser> | undefined;
    const loadUser = () => userRequest ??= discussionUser(controller.signal).catch(error => {
      userRequest = undefined;
      throw error;
    });
    async function refresh() {
      if (controller.signal.aborted || document.visibilityState === "hidden") return;
      if (fetching || locks.current.size) {
        again = true;
        return;
      }
      fetching = true;
      again = false;
      const atRevision = revision.current;
      try {
        const [data, user] = await Promise.all([
          loadTaskDiscussion(taskId, controller.signal),
          loadUser(),
        ]);
        if (!controller.signal.aborted && atRevision === revision.current)
          setState((value) => ({
            ...value,
            ...data,
            userId: user.id,
            loading: false,
            error: "",
          }));
        else again = true;
      } catch (error) {
        if (!controller.signal.aborted)
          setState((value) => ({
            ...value,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "Could not load discussion.",
          }));
      } finally {
        fetching = false;
        if (again && !controller.signal.aborted && !locks.current.size)
          void refresh();
      }
    }
    reload.current = () => void refresh();
    void refresh();
    const onFocus = () => void refresh(),
      timer = window.setInterval(onFocus, 30000);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      version.current = generation + 1;
      controller.abort();
      uploadController.current?.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [taskId]);
  async function change(id: string, body: string | null, userId: string) {
    if (owner.current !== taskId || locks.current.has(id) || !userId)
      return false;
    if (body !== null) commentSchema.parse({ body });
    const generation = version.current;
    locks.current.add(id);
    revision.current++;
    const temporary = "pending-" + crypto.randomUUID();
    update((value) => ({
      ...value,
      pending: [...value.pending, id],
      comments:
        id === "new"
          ? [
              ...value.comments,
              {
                id: temporary,
                taskId,
                authorId: userId,
                body: body!,
                createdAt: new Date().toISOString(),
              },
            ]
          : value.comments,
    }));
    try {
      const saved =
        id === "new"
          ? await createComment(taskId, body!)
          : body !== null
            ? await editComment(id, body)
            : await deleteComment(id);
      if (version.current !== generation) return false;
      update((value) => ({
        ...value,
        comments:
          body === null
            ? value.comments.filter((item) => item.id !== id)
            : id === "new"
              ? value.comments.map((item) =>
                  item.id === temporary ? (saved as TaskComment) : item,
                )
              : value.comments.map((item) =>
                  item.id === id ? (saved as TaskComment) : item,
                ),
      }));
      return true;
    } catch (error) {
      if (version.current === generation) {
        update((value) => ({
          ...value,
          comments: value.comments.filter((item) => item.id !== temporary),
        }));
        throw error;
      }
      return false;
    } finally {
      if (version.current === generation) {
        locks.current.delete(id);
        revision.current++;
        update((value) => ({
          ...value,
          pending: value.pending.filter((item) => item !== id),
        }));
        reload.current();
      }
    }
  }
  async function upload(files: File[]) {
    if (owner.current !== taskId || locks.current.has("upload")) return;
    const generation = version.current,
      controller = new AbortController();
    uploadController.current = controller;
    locks.current.add("upload");
    revision.current++;
    update((value) => ({
      ...value,
      uploading: true,
      uploads: files.map((file) => ({ file, name: file.name, percent: null })),
    }));
    const changeUpload = (
      index: number,
      patch: { percent?: number | null; error?: string },
    ) => {
      if (version.current === generation)
        update((value) => ({
          ...value,
          uploads: value.uploads.map((item, i) =>
            i === index ? { ...item, ...patch } : item,
          ),
        }));
    };
    try {
      for (let index = 0; index < files.length; index++) {
        if (controller.signal.aborted) break;
        try {
          await validateAttachment(files[index]);
          changeUpload(index, { percent: 0 });
          const saved = await uploadTaskAttachment(
            taskId,
            files[index],
            (loaded, total) =>
              changeUpload(index, {
                percent: Math.min(100, Math.round((loaded / total) * 100)),
              }),
            controller.signal,
          );
          if (version.current === generation)
            update((value) => ({
              ...value,
              attachments: [
                ...value.attachments.filter((item) => item.id !== saved.id),
                saved,
              ],
            }));
          changeUpload(index, { percent: 100 });
        } catch (error) {
          if (controller.signal.aborted) break;
          changeUpload(index, {
            error: error instanceof Error ? error.message : "Upload failed.",
          });
        }
      }
    } finally {
      if (version.current === generation) {
        locks.current.delete("upload");
        revision.current++;
        update((value) => ({ ...value, uploading: false }));
        reload.current();
      }
    }
  }
  return { ...state, change, upload, refresh: () => reload.current() };
}
