import { useLayoutEffect, useRef } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./IconButton";

interface ModalProps {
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

const sizes = {
  sm: "max-w-sm",
  md: "max-w-140",
  lg: "max-w-2xl",
};

export function Modal({
  open,
  onOpenChange,
  title,
  eyebrow,
  description,
  children,
  footer,
  size = "md",
  closeLabel = "Close modal",
  closeDisabled = false,
  restoreFocusTo,
  className = "",
  overlayClassName = "",
  headerClassName = "",
  contentClassName = "",
}: ModalProps) {
  // The modal is opened programmatically (no Dialog.Trigger), so Radix
  // cannot restore focus by itself. Remember the opener and focus it on close.
  const openerRef = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (open) {
      openerRef.current =
        restoreFocusTo ??
        (document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null);
    }
  }, [open, restoreFocusTo]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={`fixed inset-0 z-50 bg-scrim ${overlayClassName}`}
        />

        <Dialog.Content
          {...(!description ? { "aria-describedby": undefined } : {})}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            openerRef.current?.focus();
          }}
          className={`
            fixed left-1/2 top-18 z-50
            flex max-h-[calc(100dvh-96px)] w-[calc(100%-2rem)]
            -translate-x-1/2 flex-col
            rounded-dialog bg-surface shadow-overlay
            ${sizes[size]} ${className}
          `}
        >
          <div
            className={`flex items-start justify-between gap-3 px-6 pb-1 pt-5 ${headerClassName}`}
          >
            <div>
              {eyebrow && <p className="eyebrow">{eyebrow}</p>}
              <Dialog.Title className="text-h2 font-semibold">
                {title}
              </Dialog.Title>
            </div>

            <Dialog.Close asChild>
              <IconButton
                icon={<X size={16} />}
                label={closeLabel}
                disabled={closeDisabled}
              />
            </Dialog.Close>
          </div>

          <div
            className={`flex flex-col gap-4 overflow-y-auto px-6 pb-5 pt-4 ${contentClassName}`}
          >
            {description && (
              <Dialog.Description className="text-sm text-ink-3">
                {description}
              </Dialog.Description>
            )}

            {children}
          </div>

          {footer && (
            <div
              className="
                flex flex-wrap items-center justify-end gap-2
                rounded-b-dialog border-t border-line
                bg-surface-2 px-6 py-3.5
              "
            >
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
