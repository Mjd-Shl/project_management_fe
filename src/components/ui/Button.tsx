import { LoaderCircle } from "../../assets/icons";
import type { ButtonProps } from "../../types/ui";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingLabel = "Loading...",
  iconOnly = false,
  disabled = false,
  type = "button",
  children,
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`ui-button ui-button-${variant} ui-button-${iconOnly ? "icon-" : ""}${size} ${className}`}
    >
      {loading ? (
        <>
          <LoaderCircle
            size={14}
            className="motion-safe:animate-spin"
            aria-hidden="true"
          />
          {!iconOnly && loadingLabel}
        </>
      ) : (
        children
      )}
    </button>
  );
}
