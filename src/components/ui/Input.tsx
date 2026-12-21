import { useId } from "react";
import type { InputProps } from "../../types/ui";

export function Input({
  label,
  error,
  helperText,
  "aria-describedby": describedBy,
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
    <div className="ui-field">
      {label && (
        <label
          htmlFor={inputId}
          className="ui-field-label"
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
        className={`ui-control ui-input ${className}`}
      />

      {(error || helperText) && (
        <p
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={error ? "ui-field-error" : "ui-field-help"}
        >
          {error || helperText}
        </p>
      )}
    </div>
  );
}
