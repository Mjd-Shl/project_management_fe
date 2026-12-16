import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchWorkspaces } from '../../apis/workspaces/workspacesApi';
import { WorkspacesContext } from '../../services/workspaces/workspaceContext';
import type { Workspace } from "../../types/api/apiTypes";
import type { WorkspacesProviderProps } from "../../types/components/workspaces/WorkspacesProvider";

export function WorkspacesProvider({ children }: WorkspacesProviderProps) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setWorkspaces(await fetchWorkspaces())
      setLoaded(true)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data fetch on mount
    void reload()
  }, [reload])

  const value = useMemo(
    () => ({ workspaces, loading, loaded, error, reload }),
    [workspaces, loading, loaded, error, reload],
  )
  return <WorkspacesContext.Provider value={value}>{children}</WorkspacesContext.Provider>
}
