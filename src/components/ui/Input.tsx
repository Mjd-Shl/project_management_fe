import { useId } from "react";
import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export function Input({
  label,
  error,
  helperText,
  'aria-describedby': describedBy,
  disabled = false,
  type = "text",
  className = "",
  id,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = `${inputId}-description`;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-ink-2"
        >
          {label}
        </label>
      )}

      <input
        {...props}
        id={inputId}
        type={type}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={[describedBy, error || helperText ? descriptionId : undefined].filter(Boolean).join(' ') || undefined}
        className={`
          h-9 w-full rounded-control border bg-surface
          px-3 text-body text-ink outline-none
          transition-[border-color,box-shadow]
          placeholder:text-ink-3
          read-only:bg-surface-2 read-only:text-ink-2
          disabled:cursor-not-allowed disabled:opacity-50
          ${error
            ? "border-negative focus:ring-[3px] focus:ring-negative-soft"
            : "border-line-strong focus:border-primary focus:ring-[3px] focus:ring-gold/30"}
          ${className}
        `}
      />

      {(error || helperText) && (
        <p
          id={descriptionId}
          role={error ? 'alert' : undefined}
          className={`text-cap ${
            error ? "font-medium text-negative" : "text-ink-3"
          }`}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}
