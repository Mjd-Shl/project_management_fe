import type { ComponentProps, ReactNode } from "react";
import type { Button } from "../../../components/ui/Button";

export interface IconButtonProps
  extends Omit<ComponentProps<typeof Button>, "children" | "iconOnly"> {
  icon: ReactNode;
  label: string;
}
