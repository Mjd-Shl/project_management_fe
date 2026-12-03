import type { HTMLAttributes } from "react";
import {
  ChevronsUp,
  ChevronUp,
  Equal,
  ChevronDown,
  ChevronsDown,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";
/** The five API priority values, LOWEST to HIGHEST.
 *  "urgent" is a deprecated alias of "highest". */
export type TaskPriority =
  | "lowest"
  | "low"
  | "medium"
  | "high"
  | "highest"
  | "urgent";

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

const variants: Record<string, string> = {
  neutral: "bg-surface-3 text-ink-2",
  primary: "bg-gold-soft text-gold-ink",
  success: "bg-positive-soft text-positive",
  warning: "bg-warning-soft text-warning",
  danger: "bg-negative-soft text-negative",
  info: "bg-info-soft text-info",

  /* Task status: 6px dot, soft tint */
  "todo": "bg-surface-3 text-ink-2",
  "in-progress": "bg-info-soft text-info",
  "in-review": "bg-violet-soft text-violet",
  "done": "bg-positive-soft text-positive",

  /* Task priority: arrow icon, soft tint */
  highest: "bg-negative-soft text-negative",
  high: "bg-orange-soft text-orange",
  medium: "bg-gold-soft text-gold-ink",
  low: "bg-info-soft text-info",
  lowest: "bg-surface-3 text-ink-3",
  urgent: "bg-negative-soft text-negative",
};

const statusDot: TaskStatus[] = ["todo", "in-progress", "in-review", "done"];

const priorityIcons: Partial<Record<string, LucideIcon>> = {
  highest: ChevronsUp,
  urgent: ChevronsUp,
  high: ChevronUp,
  medium: Equal,
  low: ChevronDown,
  lowest: ChevronsDown,
};

export function Badge({
  variant = "neutral",
  children,
  className = "",
  ...props
}: BadgeProps) {
  const PriorityIcon = priorityIcons[variant];
  const hasDot = statusDot.includes(variant as TaskStatus);

  return (
    <span
      {...props}
      className={`
        inline-flex h-[22px] items-center rounded-full
        px-2 text-cap font-medium whitespace-nowrap
        ${PriorityIcon ? "gap-1 pl-1.5" : "gap-1.5"}
        ${variants[variant]} ${className}
      `}
    >
      {hasDot && (
        <span
          aria-hidden="true"
          className="size-1.5 rounded-full bg-current"
        />
      )}
      {PriorityIcon && <PriorityIcon size={14} aria-hidden="true" />}
      {children}
    </span>
  );
}
