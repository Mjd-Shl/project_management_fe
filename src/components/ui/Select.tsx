import { ChevronDown } from "../../assets/icons/index";
import { useId } from "react";
import type { SelectProps } from "../../types/components/ui/Select";

export function Select({
  label,
  options,
  placeholder,
  error,
  helperText,
  id,
  className = "",
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const descriptionId = `${selectId}-description`;

  return (
    <div className="ui-field">
      {label && (
        <label
          htmlFor={selectId}
          className="ui-field-label"
        >
          {label}
        </label>
      )}

      <div className="relative">
        <select
          {...props}
          id={selectId}
          aria-invalid={!!error}
          aria-describedby={
            error || helperText ? descriptionId : props["aria-describedby"]
          }
          className={`ui-select ${className}`}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}

          {options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>

        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2
                     size-4 -translate-y-1/2 text-ink-3"
        />
      </div>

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
