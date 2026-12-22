import type { LucideIcon } from "../../types/icons";
import {
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  ChevronUp,
  Equal,
} from "../../assets/icons";
import type { TaskPriority } from "../../types/tasks";
import { TASK_STATUSES, type BadgeProps, type BadgeVariant } from "../../types/ui";

const variants: Record<BadgeVariant, string> = {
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
  HIGHEST: "bg-negative-soft text-negative",
  HIGH: "bg-orange-soft text-orange",
  MEDIUM: "bg-gold-soft text-gold-ink",
  LOW: "bg-info-soft text-info",
  LOWEST: "bg-surface-3 text-ink-3",
};

const statusDots: ReadonlySet<BadgeVariant> = new Set(TASK_STATUSES);

const priorityIcons: Partial<Record<BadgeVariant, LucideIcon>> = {
  HIGHEST: ChevronsUp,
  HIGH: ChevronUp,
  MEDIUM: Equal,
  LOW: ChevronDown,
  LOWEST: ChevronsDown,
} satisfies Record<TaskPriority, LucideIcon>;

export function Badge({
  variant = "neutral",
  children,
  className = "",
  ...props
}: BadgeProps) {
  const PriorityIcon = priorityIcons[variant];
  const hasDot = statusDots.has(variant);

  return (
    <span
      {...props}
      className={`
        inline-flex h-5.5 items-center rounded-full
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
