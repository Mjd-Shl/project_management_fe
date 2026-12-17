import type { IconButtonProps } from "../../types/ui";
import { Button } from "./Button";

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
