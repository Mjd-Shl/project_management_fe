

export type ProjectsListStateProps = {
  loading: boolean
  error: string
  showArchived: boolean
  search: string
  canCreate: boolean
  onRetry: () => void
  onCreate: (opener: HTMLElement) => void
}
