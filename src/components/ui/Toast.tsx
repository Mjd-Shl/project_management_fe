import { Toaster } from "sonner";
import type { CSSProperties } from "react";

// Navy toast with a gold icon, per the design file. All colours come
// from design tokens through the sonner overrides in index.css.
export function Toast() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      duration={4000}
      style={
        {
          /* sonner sets these inline on the toaster, so they must be
             overridden here rather than from a stylesheet */
          "--normal-bg": "var(--color-nav)",
          "--normal-text": "var(--color-primary-ink)",
          "--normal-border": "transparent",
          "--border-radius": "var(--radius-menu)",
        } as CSSProperties
      }
      toastOptions={{
        style: {
          fontFamily: "var(--font-sans)",
        },
      }}
    />
  );
}
