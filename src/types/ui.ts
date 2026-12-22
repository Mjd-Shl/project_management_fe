import type { TaskPriority } from "./tasks";
import type { Dialog } from "radix-ui";
import type { ButtonHTMLAttributes, ComponentProps, ComponentPropsWithRef, HTMLAttributes, InputHTMLAttributes, ReactElement, ReactNode, Ref, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export type ComponentSize = "sm" | "md" | "lg";
export type ChildrenProps = { children: ReactNode };

export interface AvatarProps {
  name: string;
  src?: string;
  size?: ComponentSize;
  className?: string;
}

export interface AvatarGroupProps {
  users: (AvatarProps & { id: string })[];
  max?: number;
  size?: ComponentSize;
}

export type PlaceholderPageProps = { title: string };

export const TASK_STATUSES = ["todo", "in-progress", "in-review", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export type BadgeVariant =
  | "neutral"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | TaskStatus
  | TaskPriority;

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: ComponentSize;
  loading?: boolean;
  loadingLabel?: string;
  iconOnly?: boolean;
}

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
}

export interface DialogBaseProps extends ChildrenProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  footer?: ReactNode;
}

export interface DrawerProps extends DialogBaseProps {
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
  extends Omit<ButtonProps, "children" | "iconOnly" | "loadingLabel"> {
  icon: ReactNode;
  label: string;
}

export interface FormFieldProps {
  label?: string;
  error?: string;
  helperText?: string;
}

export type InputProps = ComponentPropsWithRef<"input"> & FormFieldProps;

export interface ModalProps extends DialogBaseProps {
  eyebrow?: string;
  size?: ComponentSize;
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
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children">, FormFieldProps {
  options: SelectOption[];
  placeholder?: string;
}

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "text" | "rectangle" | "circle";
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement>, FormFieldProps {
  ref?: Ref<HTMLTextAreaElement>;
}

export interface TooltipProps {
  children: ReactElement;
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
}

export type TokenGroup = [string, [string, string, string][]];

export interface SectionProps extends ChildrenProps {
  title: string;
}
