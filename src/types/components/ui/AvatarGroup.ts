import type { AvatarProps } from "./Avatar";

export interface AvatarGroupProps {
  users: (AvatarProps & { id: string })[];
  max?: number;
  size?: "sm" | "md" | "lg";
}
