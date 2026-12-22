import { Avatar as AvatarPrimitive } from "radix-ui";
import type { AvatarProps } from "../../types/ui";

export function Avatar({
  name,
  src,
  size = "md",
  className = "",
}: AvatarProps) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");

  return (
    <AvatarPrimitive.Root
      role="img"
      aria-label={name}
      className={`
        inline-flex shrink-0 items-center justify-center
        overflow-hidden rounded-full bg-ink-3
        font-semibold text-primary-ink
        ui-avatar-${size} ${className}
      `}
    >
      {src && (
        <AvatarPrimitive.Image
          src={src}
          alt=""
          className="size-full object-cover"
        />
      )}

      <AvatarPrimitive.Fallback aria-hidden="true">
        {initials || "?"}
      </AvatarPrimitive.Fallback>
    </AvatarPrimitive.Root>
  );
}
