import { useId } from "react";
import type { TextareaProps } from "../../types/components/ui/Textarea";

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
    <div className="ui-field">
      {label && (
        <label htmlFor={textareaId} className="ui-field-label">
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
        className={`ui-control ui-textarea ${className}`}
      />

      {(error || helperText) && (
        <p
          id={descriptionId}
          className={error ? "ui-field-error" : "ui-field-help"}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}
