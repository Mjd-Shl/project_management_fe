import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-8 text-center">
      <div
        aria-hidden="true"
        className="
          mb-1.5 flex size-11 items-center justify-center
          rounded-card bg-surface-3 text-ink-2
        "
      >
        {icon ?? <Inbox size={22} />}
      </div>

      <h3 className="text-body font-semibold">
        {title}
      </h3>

      {description && (
        <p className="max-w-xs text-sm text-ink-3">
          {description}
        </p>
      )}

      {action && <div className="mt-2.5">{action}</div>}
    </div>
  );
}
