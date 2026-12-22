import type { AvatarGroupProps } from "../../types/ui";
import { Avatar } from "./Avatar";

export function AvatarGroup({
  users,
  max = 4,
  size = "md",
}: AvatarGroupProps) {
  const limit = Math.max(0, Math.floor(max));
  const visibleUsers = users.slice(0, limit);
  const remaining = users.length - visibleUsers.length;

  return (
    <div
      role="group"
      aria-label="Team members"
      className="flex items-center -space-x-1.5"
    >
      {visibleUsers.map((user) => (
        <Avatar
          key={user.id}
          name={user.name}
          src={user.src}
          size={size}
          className="ring-2 ring-surface"
        />
      ))}

      {remaining > 0 && (
        <span
          aria-label={`${remaining} more members`}
          className={`
            inline-flex items-center justify-center
            rounded-full bg-surface-3 font-semibold
            text-ink-2 ring-2 ring-surface
            ui-avatar-${size}
          `}
        >
          +{remaining}
        </span>
      )}
    </div>
  );
}
