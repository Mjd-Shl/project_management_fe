import { Toaster } from "sonner";
import type { CSSProperties } from "react";

// Colours come from design tokens instead of sonner's `richColors`
// preset, whose defaults fail WCAG AA contrast. The --normal-* custom
// properties are sonner's own theme variables; the semantic accent
// border and icon colours are set in index.css.
export function Toast() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      duration={4000}
      style={
        {
          "--normal-bg": "var(--color-surface)",
          "--normal-text": "var(--color-content)",
          "--normal-border": "var(--color-border)",
        } as CSSProperties
      }
      toastOptions={{
        style: {
          fontFamily: "var(--font-sans)",
          borderRadius: "var(--radius-card)",
        },
      }}
    />
  );
}
