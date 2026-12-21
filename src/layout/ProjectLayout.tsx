import { Outlet } from 'react-router-dom'

// Project views retain main's API-backed header, tabs, and content.
export default function ProjectLayout() {
  return <div className="h-full min-h-0"><Outlet /></div>
}
