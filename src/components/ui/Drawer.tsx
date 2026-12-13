import { useEffect, useRef } from "react";
import { Dialog } from "radix-ui";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { IconButton } from "./IconButton";

interface DrawerProps {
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

export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  side = "right",
  onCloseAutoFocus,
  onEscapeKeyDown,
}: DrawerProps) {
  // The drawer is opened programmatically (no Dialog.Trigger), so Radix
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
          onEscapeKeyDown={onEscapeKeyDown}
          {...(!description ? { "aria-describedby": undefined } : {})}
          onCloseAutoFocus={(event) => {
            if (onCloseAutoFocus) {
              onCloseAutoFocus(event);
              return;
            }
            event.preventDefault();
            openerRef.current?.focus();
          }}
          className={`
            fixed inset-y-0 z-50 flex w-full max-w-150
            flex-col bg-surface shadow-overlay
            ${side === "right" ? "right-0 border-l" : "left-0 border-r"}
            border-line
          `}
        >
          <div className="flex h-14 shrink-0 items-center gap-2 border-b border-line pl-6 pr-3">
            <Dialog.Title className="text-h2 font-semibold">
              {title}
            </Dialog.Title>

            <span className="flex-1" />

            <Dialog.Close asChild>
              <IconButton icon={<X size={16} />} label="Close drawer" />
            </Dialog.Close>
          </div>

          <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 pb-7 pt-5">
            {description && (
              <Dialog.Description className="text-sm text-ink-3">
                {description}
              </Dialog.Description>
            )}

            {children}
          </div>

          {footer && (
            <div className="flex justify-end gap-2 border-t border-line bg-surface-2 px-6 py-3.5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
