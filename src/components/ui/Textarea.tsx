import { useId } from "react";
import type { TextareaHTMLAttributes, Ref } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  ref?: Ref<HTMLTextAreaElement>;
  label?: string;
  error?: string;
  helperText?: string;
}

export function Textarea({
  label,
  error,
  helperText,
  id,
  rows = 4,
  className = "",
  ...props
}: TextareaProps) {
  const generatedId = useId();
  const textareaId = id ?? generatedId;
  const descriptionId = `${textareaId}-description`;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={textareaId} className="text-sm font-medium text-ink-2">
          {label}
        </label>
      )}

      <textarea
        {...props}
        id={textareaId}
        rows={rows}
        aria-invalid={!!error}
        aria-describedby={
          error || helperText ? descriptionId : props["aria-describedby"]
        }
        className={`
          w-full resize-y rounded-control border bg-surface
          px-3 py-2.5 text-body text-ink outline-none
          transition-[border-color,box-shadow]
          placeholder:text-ink-3
          read-only:bg-surface-2 read-only:text-ink-2
          disabled:cursor-not-allowed disabled:opacity-50
          ${
            error
              ? "border-negative focus:ring-[3px] focus:ring-negative-soft"
              : "border-line-strong focus:border-primary focus:ring-[3px] focus:ring-gold/30"
          }
          ${className}
        `}
      />

      {(error || helperText) && (
        <p
          id={descriptionId}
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
