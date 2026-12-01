import type { HTMLAttributes } from "react";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?:
    | "neutral"
    | "primary"
    | "success"
    | "warning"
    | "danger"
    | "info"
    | TaskStatus
    | TaskPriority;
}

export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";

const variants = {
  neutral: "bg-neutral-subtle text-content",
  primary: "bg-primary-subtle text-primary",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning",
  danger: "bg-danger-subtle text-danger",
  info: "bg-info-subtle text-info",

  /* Task status */
  "todo": "bg-status-todo-subtle text-status-todo",
  "in-progress": "bg-status-in-progress-subtle text-status-in-progress",
  "in-review": "bg-status-in-review-subtle text-status-in-review",
  "done": "bg-status-done-subtle text-status-done",

  /* Task priority */
  low: "bg-priority-low-subtle text-priority-low",
  medium: "bg-priority-medium-subtle text-priority-medium",
  high: "bg-priority-high-subtle text-priority-high",
  urgent: "bg-priority-urgent-subtle text-priority-urgent",
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
  ...props
}: BadgeProps) {
  return (
    <span
      {...props}
      className={`
        inline-flex items-center gap-1 rounded-full
        px-2.5 py-1 text-xs font-medium
        ${variants[variant]} ${className}
      `}
    >
      {children}
    </span>
  );
}