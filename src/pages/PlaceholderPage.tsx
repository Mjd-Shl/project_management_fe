import type { PlaceholderPageProps } from "../types/ui";

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  return <section className="p-6"><h1 className="text-title font-semibold">{title}</h1><p className="mt-3 text-ink-3">This page will be available in a future update.</p></section>;
}
