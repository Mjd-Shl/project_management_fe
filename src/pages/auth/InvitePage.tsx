import { Link, useLocation } from 'react-router-dom'
import AuthLayout from '../../layout/AuthLayout'

export default function InvitePage() {
  const location = useLocation()

  return (
    <AuthLayout>
      <h1>Workspace invitation</h1>
      <p>Invitation acceptance will be available with TL-126.</p>
      <Link className="text-info" to={`/login?returnTo=${encodeURIComponent(location.pathname)}`}>
        Log in
      </Link>
    </AuthLayout>
  )
}
