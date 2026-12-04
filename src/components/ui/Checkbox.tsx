import { useId } from "react";
import type { InputHTMLAttributes } from "react";

interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  variant?: "checkbox" | "switch";
}

export function Checkbox({
  label,
  variant = "checkbox",
  id,
  disabled,
  className = "",
  ...props
}: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;

  return (
    <label
      htmlFor={checkboxId}
      className={`
        inline-flex items-center gap-2 text-sm text-ink
        ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}
      `}
    >
      <input
        {...props}
        id={checkboxId}
        type="checkbox"
        role={variant === "switch" ? "switch" : undefined}
        disabled={disabled}
        className={`
          ${variant === "switch" ? "peer sr-only" : "size-4 shrink-0 rounded-xs accent-primary"}
          focus-visible:outline-2
          focus-visible:outline-offset-2
          focus-visible:outline-gold
          disabled:cursor-not-allowed
          ${className}
        `}
      />

      {variant === "switch" && <span aria-hidden="true" className="relative h-[18px] w-8 shrink-0 rounded-full bg-line-strong transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-3.5 after:rounded-full after:bg-surface after:shadow-card after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-3.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold-ink" />}

      <span>{label}</span>
    </label>
  );
}
