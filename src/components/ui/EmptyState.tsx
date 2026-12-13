import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  headingLevel = 3,
  className = "",
}: EmptyStateProps) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <div className={`flex flex-col items-center gap-1.5 px-6 py-8 text-center ${className}`}>
      <div
        aria-hidden="true"
        className="
          mb-1.5 flex size-11 items-center justify-center
          rounded-card bg-surface-3 text-ink-2
        "
      >
        {icon ?? <Inbox size={22} />}
      </div>

      <Heading className="text-body font-semibold">
        {title}
      </Heading>

      {description && (
        <p className="max-w-xs text-sm text-ink-3">
          {description}
        </p>
      )}

      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}
