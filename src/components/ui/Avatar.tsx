import { Avatar as AvatarPrimitive } from "radix-ui";

export interface AvatarProps {
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  color?: string;
}

const sizes = {
  sm: "size-6 text-[10px]",
  md: "size-8 text-cap",
  lg: "size-10 text-body",
};

export function Avatar({
  name,
  src,
  size = "md",
  className = "",
  color,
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
      style={color ? { backgroundColor: color } : undefined}
      className={`
        inline-flex shrink-0 items-center justify-center
        overflow-hidden rounded-full bg-ink-3
        font-semibold text-primary-ink
        ${sizes[size]} ${className}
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
