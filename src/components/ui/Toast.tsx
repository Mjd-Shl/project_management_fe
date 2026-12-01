import { Toaster } from "sonner";

// Colours come from the token-based overrides in index.css instead of
// sonner's `richColors` preset, whose defaults fail WCAG AA contrast.
export function Toast() {
  return (
    <Toaster
      position="bottom-right"
      closeButton
      duration={4000}
      toastOptions={{
        style: {
          fontFamily: "var(--font-sans)",
          borderRadius: "var(--radius-card)",
        },
      }}
    />
  );
}
