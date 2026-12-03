import type { ButtonHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  iconOnly?: boolean;
}

const variants = {
  primary: "bg-primary text-primary-ink hover:bg-primary-hover",
  secondary: "bg-surface border-line-strong text-ink hover:bg-surface-2",
  // outline is a visual alias of secondary in the new design
  outline: "bg-surface border-line-strong text-ink hover:bg-surface-2",
  danger: "bg-negative text-primary-ink hover:brightness-92",
  ghost: "text-ink-2 hover:bg-surface-3 hover:text-ink",
};

const sizes = {
  sm: "h-8 px-3 text-sm gap-1.5",
  md: "h-9 px-3.5 text-body gap-2",
  lg: "h-11 px-5 text-[15px] gap-2 rounded-menu",
};

const iconSizes = {
  sm: "size-8",
  md: "size-9",
  lg: "size-11 rounded-menu",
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
      className={`
        inline-flex shrink-0 items-center justify-center
        whitespace-nowrap rounded-control border border-transparent
        font-medium transition-colors
        focus-visible:outline-2
        focus-visible:outline-offset-2
        focus-visible:outline-gold
        disabled:pointer-events-none disabled:cursor-not-allowed
        disabled:opacity-40
        ${variants[variant]}
        ${iconOnly ? iconSizes[size] : sizes[size]}
        ${className}
      `}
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
