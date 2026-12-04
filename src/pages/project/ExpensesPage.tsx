import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Check, Download, FileText, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar } from '../../components/ui/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Drawer } from '../../components/ui/Drawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { IconButton } from '../../components/ui/IconButton'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useProjectView } from '../../services/projectView'
import { dateLabel, money, today, updateWorkspace } from '../../services/workspaceStore'
import type { Expense } from '../../services/workspaceStore'
import { expenseSchema } from '../../services/workspaceSchema'
import type { ExpenseDraft } from '../../services/workspaceSchema'

export default function ExpensesPage() {
  const { state, project } = useProjectView()
  const [status, setStatus] = useState('All')
  const [category, setCategory] = useState('All')
  const [author, setAuthor] = useState('All')
  const [logging, setLogging] = useState(false)
  const [receipt, setReceipt] = useState('')
  const [rejecting, setRejecting] = useState('')
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ExpenseDraft>({ resolver: zodResolver(expenseSchema), defaultValues: { amount: '', category: 'Software', date: today(), description: '' } })
  if (!project) return null
  const all = state.expenses.filter(expense => expense.projectId === project.id)
  const filtered = all.filter(expense => (status === 'All' || expense.status === status) && (category === 'All' || expense.category === category) && (author === 'All' || expense.authorId === author))
  const budget = project.budget
  const canApprove = ['Owner', 'Admin'].includes(state.profile.role)
  const canLog = state.profile.role !== 'Viewer' && !project.archived
  const categories = ['Software', 'Contractors', 'Hardware', 'Travel', 'Marketing', 'Other']
  function approve(expense: Expense) {
    updateWorkspace(draft => { draft.expenses.find(item => item.id === expense.id)!.status = 'Approved'; const current = draft.projects.find(item => item.id === project!.id)!.budget; if (current) { current.approved += expense.amount; current.pending = Math.max(0, current.pending - expense.amount) } })
    toast.success(`${money(expense.amount, budget?.currency)} approved`)
  }
  function reject(expense: Expense) {
    if (!reason.trim()) { setReasonError('A reason is required.'); return }
    updateWorkspace(draft => { Object.assign(draft.expenses.find(item => item.id === expense.id)!, { status: 'Rejected', reason: reason.trim() }); const current = draft.projects.find(item => item.id === project!.id)!.budget; if (current) current.pending = Math.max(0, current.pending - expense.amount) })
    setRejecting(''); setReason(''); setReasonError(''); toast.success('Expense rejected')
  }
  const submit = handleSubmit(values => {
    const amount = Math.round(Number(values.amount) * 100) / 100
    updateWorkspace(draft => { draft.expenses.unshift({ id: crypto.randomUUID(), projectId: project.id, amount, category: values.category, date: values.date, description: values.description, authorId: 'mh', status: 'Pending', receipt, reason: '' }); const current = draft.projects.find(item => item.id === project.id)!.budget; if (current) current.pending += amount })
    setLogging(false); reset(); setReceipt(''); toast.success('Expense logged. It’s waiting for approval.')
  })
  function exportCsv() {
    const quote = (value: unknown) => { let text = String(value ?? ''); if (/^[=+\-@]/.test(text)) text = `'${text}`; return `"${text.replaceAll('"', '""')}"` }
    const rows = [['Date', 'Category', 'Note', 'Logged by', 'Amount', 'Currency', 'Status'], ...filtered.map(expense => [expense.date, expense.category, expense.description, state.members.find(member => member.id === expense.authorId)?.name ?? '', expense.amount, budget?.currency ?? 'USD', expense.status])]
    const url = URL.createObjectURL(new Blob([rows.map(row => row.map(quote).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${project!.key}-expenses.csv`; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return <div className="flex flex-col gap-4 px-4 pt-5 pb-8 sm:px-8">
    <section className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[{ label: 'Budget', amount: budget?.amount ?? 0, sub: budget ? budget.currency : 'No budget set', color: '' }, { label: 'Approved spend', amount: budget?.approved ?? all.filter(expense => expense.status === 'Approved').reduce((sum, expense) => sum + expense.amount, 0), sub: 'Counts towards budget', color: 'text-primary' }, { label: 'Pending approval', amount: budget?.pending ?? all.filter(expense => expense.status === 'Pending').reduce((sum, expense) => sum + expense.amount, 0), sub: `${all.filter(expense => expense.status === 'Pending').length} expenses`, color: 'text-warning' }, { label: 'Remaining', amount: budget ? budget.amount - budget.approved : 0, sub: 'Budget less approved spend', color: budget && budget.approved > budget.amount ? 'text-negative' : 'text-positive' }].map(figure => <div key={figure.label} className="flex flex-col gap-1"><span className="text-cap text-ink-3">{figure.label}</span><b className={`text-[26px] leading-8 font-semibold tracking-[-.02em] ${figure.color}`}>{money(figure.amount, budget?.currency)}</b><small className="text-cap text-ink-3">{figure.sub}</small></div>)}</div>
      {budget && <><div className="flex h-2 overflow-hidden rounded-full bg-surface-3"><span className={budget.approved >= budget.amount ? 'bg-negative' : 'bg-primary'} style={{ width: `${Math.min(100, budget.approved / budget.amount * 100)}%` }} /><span className="bg-gold" style={{ width: `${Math.max(0, Math.min(100 - budget.approved / budget.amount * 100, budget.pending / budget.amount * 100))}%` }} /></div><p className="text-cap text-ink-3"><span className="mr-3">● Approved</span><span className="text-gold-ink">● Pending</span> · Pending expenses are shown separately and do not count toward approved spend.</p></>}
    </section>
    <div className="flex flex-wrap items-center gap-2"><div className="flex max-w-full gap-1 overflow-auto rounded-control border border-line bg-surface p-1">{['All', 'Pending', 'Approved', 'Rejected'].map(value => <Button key={value} size="sm" variant={status === value ? 'primary' : 'ghost'} onClick={() => setStatus(value)}>{value === 'Pending' ? 'Waiting for approval' : value}{value === 'All' && <Badge className={status === 'All' ? 'bg-surface/20! text-primary-ink!' : ''}>{all.length}</Badge>}</Button>)}</div><Select aria-label="Expense category filter" value={category} onChange={event => setCategory(event.target.value)} options={[{ value: 'All', label: 'Category: All' }, ...categories.map(value => ({ value, label: value }))]} /><Select aria-label="Logged by filter" value={author} onChange={event => setAuthor(event.target.value)} options={[{ value: 'All', label: 'Logged by: Anyone' }, ...state.members.map(member => ({ value: member.id, label: member.name }))]} /><span className="flex-1" /><Button variant="secondary" size="sm" onClick={exportCsv}><Download size={14} />Export CSV</Button>{canLog && <Button size="sm" onClick={() => setLogging(true)}><Plus size={14} />Log expense</Button>}</div>
    {filtered.length ? <div className="overflow-x-auto rounded-card border border-line bg-surface shadow-card"><table className="w-full min-w-[950px] text-sm"><thead className="bg-surface-2 text-left text-cap text-ink-3"><tr>{['Date', 'Category', 'Note', 'Logged by', 'Amount', 'Status', 'Receipt', 'Actions'].map(label => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead><tbody>{filtered.map(expense => <tr key={expense.id} className="border-t border-line align-top"><td className="px-4 py-4 whitespace-nowrap">{dateLabel(expense.date)}</td><td className="px-4 py-4">{expense.category}</td><td className="min-w-48 px-4 py-4">{expense.description}{expense.reason && <p className="mt-1 text-cap text-negative">Reason: {expense.reason}</p>}{rejecting === expense.id && <div className="mt-3 flex flex-col gap-2 rounded-control bg-negative-soft p-3"><Input label="Rejection reason" value={reason} onChange={event => setReason(event.target.value)} error={reasonError} /><div className="flex gap-2"><Button variant="secondary" size="sm" onClick={() => { setRejecting(''); setReason(''); setReasonError('') }}>Cancel</Button><Button variant="danger" size="sm" onClick={() => reject(expense)}>Reject expense</Button></div></div>}</td><td className="px-4 py-4"><span className="flex items-center gap-2"><Avatar name={state.members.find(member => member.id === expense.authorId)?.name ?? state.profile.name} size="sm" /><span className="whitespace-nowrap text-cap">{state.members.find(member => member.id === expense.authorId)?.name.split(' ')[0]}</span></span></td><td className="px-4 py-4 text-right font-medium whitespace-nowrap">{money(expense.amount, budget?.currency)}</td><td className="px-4 py-4"><Badge variant={expense.status === 'Approved' ? 'success' : expense.status === 'Pending' ? 'warning' : 'danger'}>{expense.status}</Badge></td><td className="px-4 py-4">{expense.receipt ? <span title={expense.receipt}><FileText size={18} className="text-ink-3" /><span className="sr-only">{expense.receipt}</span></span> : '—'}</td><td className="px-4 py-4">{expense.status === 'Pending' && canApprove && <div className="flex gap-1"><IconButton size="sm" icon={<Check size={16} />} label={`Approve ${expense.description}`} onClick={() => approve(expense)} /><IconButton size="sm" icon={<X size={16} />} label={`Reject ${expense.description}`} onClick={() => { setRejecting(expense.id); setReason(''); setReasonError('') }} /></div>}</td></tr>)}</tbody></table></div> : <EmptyState title="No expenses match these filters" description="Choose different filters or log an expense." />}
    <Drawer open={logging} onOpenChange={setLogging} title="Log an expense" description={`Recorded in ${budget?.currency ?? 'USD'}.`} footer={<><Button variant="secondary" onClick={() => setLogging(false)}>Cancel</Button><Button type="submit" form="expense-form">Log expense</Button></>}><form id="expense-form" onSubmit={submit} noValidate className="flex flex-col gap-4"><Input label="Amount" inputMode="decimal" placeholder="0.00" {...register('amount')} error={errors.amount?.message} /><Select label="Category" options={categories.map(value => ({ value, label: value }))} {...register('category')} error={errors.category?.message} /><Input label="Date" type="date" {...register('date')} error={errors.date?.message} /><Textarea label="Note" rows={3} placeholder="What was it for?" {...register('description')} error={errors.description?.message} /><Input label="Receipt (optional)" type="file" accept="image/*,.pdf" onChange={event => { const file = event.target.files?.[0]; if (file && file.size > 10 * 1024 * 1024) { toast.error('Receipt must be 10 MB or smaller'); event.target.value = ''; return } setReceipt(file?.name ?? '') }} />{receipt && <p className="text-cap text-ink-3">{receipt}</p>}</form></Drawer>
  </div>
}
