import { DropdownMenu } from "radix-ui";
import type { ReactNode, ReactElement } from "react";

interface DropdownItem {
  id: string;
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

interface DropdownProps {
  trigger: ReactElement;
  items: DropdownItem[];
  align?: "start" | "center" | "end";
}

export function Dropdown({
  trigger,
  items,
  align = "end",
}: DropdownProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {trigger}
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={6}
          className="
            z-50 min-w-[200px] rounded-menu border
            border-line bg-surface p-1.5 shadow-raised
          "
        >
          {items.map((item) => (
            <DropdownMenu.Item
              key={item.id}
              disabled={item.disabled}
              onSelect={item.onSelect}
              className={`
                flex h-8 cursor-pointer select-none items-center gap-2.5
                rounded-sm px-2.5 text-[13.5px] outline-none
                data-highlighted:bg-surface-2
                data-disabled:pointer-events-none
                data-disabled:opacity-40
                ${item.danger ? "text-negative" : "text-ink"}
              `}
            >
              {item.icon && (
                <span
                  aria-hidden="true"
                  className={item.danger ? "text-negative" : "text-ink-3"}
                >
                  {item.icon}
                </span>
              )}

              {item.label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
