import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { safeReturnPath } from '../../schemas/auth/authSchema'

export function useAuthPage(title: string) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const location = useLocation()
  const returnTo = safeReturnPath(new URLSearchParams(location.search).get('returnTo'))

  useEffect(() => {
    document.title = `${title} · Taskline`
    headingRef.current?.focus({ preventScroll: true })
  }, [title])

  const destination = (path: string) => `${path}${returnTo === '/' ? '' : `?returnTo=${encodeURIComponent(returnTo)}`}`
  return { headingRef, returnTo, destination }
}
