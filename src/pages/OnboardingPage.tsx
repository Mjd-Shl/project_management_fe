import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { toast } from 'sonner'
import AuthLayout from '../layout/AuthLayout'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useSession } from '../services/authSession'
import { workspaceSettingsSchema } from '../services/workspaceSchema'
import { projectColors, updateWorkspace, useWorkspace } from '../services/workspaceStore'

const schema = workspaceSettingsSchema.extend({ emails: z.string().refine(value => !value.trim() || value.split(/[,;\s]+/).filter(Boolean).every(email => z.email().safeParse(email).success), 'Enter valid emails, separated by commas.') })

export default function OnboardingPage() {
  const navigate = useNavigate()
  const session = useSession()
  const state = useWorkspace()
  const { register, handleSubmit, setValue, formState: { errors, dirtyFields } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { name: '', slug: '', emails: '' } })
  const submit = handleSubmit(values => {
    updateWorkspace(draft => {
      draft.workspace = { id: values.slug, slug: values.slug, name: values.name }
      draft.members = [{ id: 'mh', name: session.user?.name || state.profile.name || 'You', email: state.profile.email, role: 'Owner', joined: new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(new Date()), color: projectColors[0] }]
      draft.projects = []; draft.tasks = []; draft.expenses = []; draft.notifications = []
      draft.invitations = [...new Set(values.emails.split(/[,;\s]+/).filter(Boolean))].map(email => ({ id: crypto.randomUUID(), email, role: 'Member', status: 'Pending', expires: 'In 7 days' }))
      draft.ready = true; draft.error = ''
    })
    toast.success('Workspace created'); navigate(`/w/${values.slug}`, { replace: true })
  })
  return <AuthLayout><form onSubmit={submit} noValidate className="flex flex-col gap-[18px]" aria-labelledby="onboarding-title"><span className="text-cap text-ink-3"><b className="font-semibold text-gold-ink">Step 1 of 1</b> · Set up</span><div><h1 id="onboarding-title" className="mt-1.5 text-display font-semibold tracking-[-.02em]">Create your workspace</h1><p className="text-body text-ink-3">A workspace holds your team’s projects. You can create more later.</p></div><Input label="Workspace name" className="h-11! rounded-menu!" {...register('name', { onChange: event => { if (!dirtyFields.slug) setValue('slug', String(event.target.value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) } })} error={errors.name?.message} /><Input label="Workspace URL" className="h-11! rounded-menu!" {...register('slug')} error={errors.slug?.message} helperText="taskline.app/your-workspace" /><Input label="Invite teammates (optional)" className="h-11! rounded-menu!" placeholder="omar@example.com, lina@example.com" {...register('emails')} error={errors.emails?.message} helperText="They join as Members. You can change roles later." /><Button size="lg" type="submit" className="w-full">Create workspace</Button></form></AuthLayout>
}
