import type { HTMLAttributes } from "react";

export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";

export type TaskPriority =
  | "LOWEST"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "HIGHEST";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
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
