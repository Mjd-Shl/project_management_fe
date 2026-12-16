import type { ReactNode } from "react";

export type FullPageProps = { children: ReactNode };

export type FullPageErrorProps = { message: string; onRetry: () => void; retrying: boolean };
