import type { ReactElement, ReactNode } from "react";

export interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export interface DropdownProps {
  trigger: ReactElement;
  items: DropdownItem[];
  align?: "start" | "center" | "end";
}
