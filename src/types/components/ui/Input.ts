import type { ComponentPropsWithRef } from "react";

export interface InputProps extends ComponentPropsWithRef<"input"> {
  label?: string;
  error?: string;
  helperText?: string;
}
