import type { ReactNode } from "react";

export interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  eyebrow?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  closeLabel?: string;
  closeDisabled?: boolean;
  restoreFocusTo?: HTMLElement | null;
  className?: string;
  overlayClassName?: string;
  headerClassName?: string;
  contentClassName?: string;
}
