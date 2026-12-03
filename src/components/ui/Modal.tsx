import { useEffect, useRef } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "./IconButton";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
}

const sizes = {
  sm: "max-w-sm",
  md: "max-w-[560px]",
  lg: "max-w-2xl",
};

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
}: ModalProps) {
  // The modal is opened programmatically (no Dialog.Trigger), so Radix
  // cannot restore focus by itself. Remember the opener and focus it on close.
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open && document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement;
    }
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-scrim" />

        <Dialog.Content
          {...(!description ? { "aria-describedby": undefined } : {})}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            openerRef.current?.focus();
          }}
          className={`
            fixed left-1/2 top-[72px] z-50
            flex max-h-[calc(100dvh-96px)] w-[calc(100%-2rem)]
            -translate-x-1/2 flex-col
            rounded-dialog bg-surface shadow-overlay
            ${sizes[size]}
          `}
        >
          <div className="flex items-start justify-between gap-3 px-6 pb-1 pt-5">
            <Dialog.Title className="text-h2 font-semibold">
              {title}
            </Dialog.Title>

            <Dialog.Close asChild>
              <IconButton icon={<X size={16} />} label="Close modal" />
            </Dialog.Close>
          </div>

          <div className="flex flex-col gap-4 overflow-y-auto px-6 pb-5 pt-4">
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
