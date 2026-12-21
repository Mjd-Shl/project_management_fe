import type { Button } from "../components/ui/Button";
import type { Dialog } from "radix-ui";
import type { ButtonHTMLAttributes, ComponentProps, ComponentPropsWithRef, HTMLAttributes, InputHTMLAttributes, ReactElement, ReactNode, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export interface AvatarProps {
  name: string;
  src?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export interface AvatarGroupProps {
  users: (AvatarProps & { id: string })[];
  max?: number;
  size?: "sm" | "md" | "lg";
}

export type PlaceholderPageProps = { title: string };

export type TaskStatus = "todo" | "in-progress" | "in-review" | "done";

export type TaskPriority =
  | "LOWEST"
  | "LOW"
  | "MEDIUM"
  | "HIGH"
  | "HIGHEST";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?:
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | TaskStatus
  | TaskPriority;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  iconOnly?: boolean;
}

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: "left" | "right";
  onEscapeKeyDown?: ComponentProps<typeof Dialog.Content>["onEscapeKeyDown"];
  onCloseAutoFocus?: ComponentProps<typeof Dialog.Content>["onCloseAutoFocus"];
}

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

export interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  headingLevel?: 2 | 3;
  className?: string;
}

export interface IconButtonProps
  extends Omit<ComponentProps<typeof Button>, "children" | "iconOnly"> {
  icon: ReactNode;
  label: string;
}

export interface InputProps extends ComponentPropsWithRef<"input"> {
  label?: string;
  error?: string;
  helperText?: string;
}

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

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label?: string;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  helperText?: string;
}

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "rectangle" | "circle";
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
  label?: string;
  error?: string;
  helperText?: string;
}

export interface TooltipProps {
  children: ReactElement;
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

export type TooltipProviderProps = { children: ReactNode };

export interface SectionProps {
  title: string;
  children: ReactNode;
}
