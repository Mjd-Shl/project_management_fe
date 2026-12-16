

export type ProjectsToolbarProps = {
  loading: boolean
  pageError: string
  projectCount: number
  showArchived: boolean
  canViewArchived: boolean
  search: string
  onShowArchivedChange: (show: boolean) => void
  onSearchChange: (search: string) => void
}
