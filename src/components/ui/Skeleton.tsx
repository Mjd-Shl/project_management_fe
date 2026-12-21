import type { SkeletonProps } from "../../types/ui";

const variants = {
  text: "h-4 w-full rounded-sm",
  rectangle: "h-24 w-full rounded-card",
  circle: "size-10 rounded-full",
};

export function Skeleton({
  variant = "rectangle",
  className = "",
  ...props
}: SkeletonProps) {
  return (
    <div
      {...props}
      aria-hidden="true"
      className={`skeleton ${variants[variant]} ${className}`}
    />
  );
}
