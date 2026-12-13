import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell } from "lucide-react";
import { IconButton } from "./ui/IconButton";
import { Button } from "./ui/Button";
import { Drawer } from "./ui/Drawer";
import {
  loadNotifications,
  markNotificationRead,
} from "../services/notificationsApi";
import type { AppNotification } from "../services/notificationsApi";

export default function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<string[]>([]);
  const request = useRef(0);
  const mounted = useRef(false);
  const locks = useRef(new Set<string>());
  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    const refresh = async () => {
      if (document.visibilityState === "hidden" || locks.current.size) return;
      const version = ++request.current;
      try {
        const result = await loadNotifications(controller.signal);
        if (!controller.signal.aborted && version === request.current) {
          setItems(result);
          setError("");
          setLoading(false);
        }
      } catch (error) {
        if (!controller.signal.aborted && version === request.current) {
          setError(
            error instanceof Error
              ? error.message
              : "Could not load notifications.",
          );
          setLoading(false);
        }
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("notifications:refresh", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      mounted.current = false;
      controller.abort();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("notifications:refresh", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [retry]);
  async function read(item: AppNotification) {
    if (item.readAt || locks.current.has(item.id)) return;
    locks.current.add(item.id);
    request.current++;
    setPending((value) => [...value, item.id]);
    try {
      const saved = await markNotificationRead(item.id);
      if (mounted.current) {
        setItems((value) =>
          value.map((row) => (row.id === item.id ? saved : row)),
        );
        setError("");
      }
    } catch (error) {
      if (mounted.current)
        setError(
          error instanceof Error
            ? error.message
            : "Could not mark notification as read.",
        );
    } finally {
      locks.current.delete(item.id);
      if (mounted.current) {
        setPending((value) => value.filter((id) => id !== item.id));
        setLoading(false);
      }
    }
  }
  const unread = items.filter((item) => !item.readAt).length;
  return (
    <>
      <IconButton
        label="Notifications"
        onClick={() => setOpen(true)}
        icon={
          <span className="relative">
            <Bell size={18} />
            {unread > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-2 -right-2 rounded-full bg-gold px-1 text-[10px] text-primary"
              >
                {unread}
              </span>
            )}
          </span>
        }
      />
      <Drawer
        open={open}
        onOpenChange={setOpen}
        title="Notifications"
        description={`${unread} unread notifications`}
      >
        {loading && <p role="status">Loading notifications...</p>}
        {error && (
          <div role="alert">
            <p>{error}</p>
            <Button
              variant="secondary"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry notifications
            </Button>
          </div>
        )}
        {!loading && !error && !items.length && <p>No notifications yet.</p>}
        <ul className="space-y-3">
          {items.map((item) => (
            <li
              key={item.id}
              className={`rounded-card border border-line p-4 ${item.readAt ? "bg-surface" : "bg-info-soft"}`}
            >
              <h2 className="text-sm font-semibold">
                {item.projectId ? (
                  <Link
                    to={`/projects/${encodeURIComponent(item.projectId)}/${item.kind === "BUDGET_ALERT" ? "expenses" : "board"}`}
                    onClick={() => {
                      void read(item);
                      setOpen(false);
                    }}
                  >
                    {item.title}
                  </Link>
                ) : (
                  item.title
                )}
              </h2>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm">
                {item.message}
              </p>
              <time
                className="mt-2 block text-cap text-ink-3"
                dateTime={item.createdAt}
              >
                {new Date(item.createdAt).toLocaleString()}
              </time>
              {!item.readAt && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending.includes(item.id)}
                  onClick={() => void read(item)}
                >
                  Mark as read<span className="sr-only">: {item.title}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Drawer>
    </>
  );
}
