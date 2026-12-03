import type { ComponentProps, ReactNode } from "react";
import { Button } from "./Button";

interface IconButtonProps
  extends Omit<ComponentProps<typeof Button>, "children" | "iconOnly"> {
  icon: ReactNode;
  label: string;
}

export function IconButton({
  icon,
  label,
  variant = "ghost",
  ...props
}: IconButtonProps) {
  return (
    <Button
      {...props}
      iconOnly
      variant={variant}
      aria-label={label}
    >
      {icon}
    </Button>
  );
}
