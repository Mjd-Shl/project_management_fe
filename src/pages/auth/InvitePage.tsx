import { useEffect } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Clock, LogOut, TriangleAlert } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../components/ui/Button'
import { acceptInvitation, findInvitation, initializeWorkspace, invitationMatchesAccount, useWorkspace } from '../../services/workspaceStore'
import { logout, useSession } from '../../services/authSession'
import logo from '../../assets/taskline-logo.svg'

export default function InvitePage() {
  const location = useLocation()
  const navigate = useNavigate()
  const { token = '' } = useParams()
  const session = useSession()
  const state = useWorkspace()
  useEffect(() => { if (session.status === 'authenticated') void initializeWorkspace() }, [session.status])
  const invite = findInvitation(token)
  const used = token === 'used' || invite?.status === 'Accepted'
  const expired = token === 'expired' || invite?.status === 'Cancelled' || !['mock-invite-token', 'invite-sara', 'invite-tim', 'used', 'wrong', 'expired'].includes(token) && !invite
  const email = invite?.email ?? 'sara@northwind.io'
  const wrong = token === 'wrong' || session.status === 'authenticated' && !invitationMatchesAccount(email, session.user?.email)
  const workspace = state.workspace.name || 'Atlas Studio'
  const loginPath = `/login?returnTo=${encodeURIComponent(location.pathname)}&email=${encodeURIComponent(email)}`

  return (
    <main className="flex min-h-dvh flex-col items-center bg-canvas px-6 py-10">
      <Link to="/" className="inline-flex items-center gap-2.5 text-sm font-bold tracking-[.16em] text-primary"><img src={logo} width={28} height={28} alt="" />TASKLINE</Link>
      <section className="my-auto flex w-full max-w-[440px] flex-col gap-5 rounded-card border border-line bg-surface p-8 shadow-card">
        <span className="grid size-14 place-items-center self-center rounded-card bg-gold-soft text-h2 font-bold text-gold-ink">AS</span>
        <h1 className="text-center text-title font-semibold tracking-[-.02em]">Join {workspace} on Taskline</h1>
        {expired ? <><div role="alert" className="flex items-start gap-2 rounded-control bg-warning-soft p-3 text-sm text-warning"><Clock size={18} className="shrink-0" /><span><b>This invitation has expired.</b> Invitations last 7 days. Ask the sender to send a new one.</span></div><Link to="/login"><Button size="lg" variant="secondary" className="w-full">Go to Taskline</Button></Link></>
          : used ? <><div role="status" className="flex items-start gap-2 rounded-control bg-info-soft p-3 text-sm text-info"><CheckCircle2 size={18} className="shrink-0" /><span><b>This invitation was already used.</b> If you accepted it, log in to open {workspace}.</span></div><Link to={loginPath}><Button size="lg" className="w-full">Log in</Button></Link></>
          : wrong ? <><div role="alert" className="flex items-start gap-2 rounded-control bg-negative-soft p-3 text-sm text-negative"><TriangleAlert size={18} className="shrink-0" /><span><b>This invitation is for {email}.</b> You’re logged in as {session.user?.email || 'another account'}. Log out and open the link again.</span></div><Button size="lg" variant="secondary" onClick={() => { void logout().then(() => navigate(loginPath)).catch(error => toast.error(error.message)) }}><LogOut size={16} />Log out</Button></>
          : <><p className="text-body"><b>Omar Farah</b> invited you to join <b>{workspace}</b> as a <b>{invite?.role ?? 'Member'}</b>.</p><dl className="grid grid-cols-[100px_minmax(0,1fr)] gap-3 text-sm"><dt className="text-ink-3">Invited email</dt><dd className="break-all">{email}</dd><dt className="text-ink-3">Expires</dt><dd>{invite?.expires ?? 'Mon, 7 Dec 2026'}</dd></dl>{session.status === 'authenticated' ? <Button size="lg" disabled={!state.ready || !invite} onClick={() => { if (!acceptInvitation(token, session.user?.email)) { toast.error('This invitation cannot be accepted with this account.'); return } toast.success(`Joined ${workspace}`); navigate(`/w/${state.workspace.id || 'atlas-studio'}`, { replace: true }) }}>Accept and join {workspace}</Button> : <div className="flex flex-col gap-2"><Link to={loginPath}><Button size="lg" className="w-full">Log in to accept</Button></Link><Link to={`/signup?returnTo=${encodeURIComponent(location.pathname)}&email=${encodeURIComponent(email)}`}><Button size="lg" variant="secondary" className="w-full">Create an account</Button></Link></div>}</>}
      </section>
    </main>
  )
}
