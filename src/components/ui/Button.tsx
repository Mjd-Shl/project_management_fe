import { LoaderCircle } from "../../assets/icons/index";
import type { ButtonProps } from "../../types/components/ui/Button";

const variants = {
  primary: "ui-button-primary",
  secondary: "ui-button-secondary",
  // outline is a visual alias of secondary in the new design
  outline: "ui-button-secondary",
  danger: "ui-button-danger",
  ghost: "ui-button-ghost",
};

const sizes = {
  sm: "ui-button-sm",
  md: "ui-button-md",
  lg: "ui-button-lg",
};

const iconSizes = {
  sm: "ui-button-icon-sm",
  md: "ui-button-icon-md",
  lg: "ui-button-icon-lg",
};

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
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
      className={`ui-button ${variants[variant]} ${iconOnly ? iconSizes[size] : sizes[size]} ${className}`}
    >
      {loading ? (
        <>
          <LoaderCircle
            size={14}
            className="motion-safe:animate-spin"
            aria-hidden="true"
          />
          {!iconOnly && "Loading..."}
        </>
      ) : (
        children
      )}
    </button>
  );
}
