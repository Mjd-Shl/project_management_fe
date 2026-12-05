import type { Person, Role, WorkspaceProject, Task, Expense, Invitation } from '../../services/workspaceStore'
import { columns, projectColors } from '../../services/workspaceStore'
import type { TaskPriority } from '../../components/ui/Badge'

export function createDesignWorkspace() {
  const members: Person[] = [
    { id: 'mh', name: 'Maya Haddad', email: 'maya@atlasstudio.co', role: 'Owner', joined: 'Mar 2025', color: projectColors[0] },
    { id: 'of', name: 'Omar Farah', email: 'omar@atlasstudio.co', role: 'Admin', joined: 'Apr 2025', color: projectColors[1] },
    { id: 'ls', name: 'Lina Saab', email: 'lina@atlasstudio.co', role: 'Member', joined: 'Jun 2025', color: projectColors[6] },
    { id: 'ra', name: 'Rami Aziz', email: 'rami@atlasstudio.co', role: 'Member', joined: 'Sep 2025', color: projectColors[4] },
    { id: 'jm', name: 'Jad Mansour', email: 'jad@atlasstudio.co', role: 'Member', joined: 'Jan 2026', color: projectColors[2] },
    { id: 'nk', name: 'Nour Kassem', email: 'nour@atlasstudio.co', role: 'Viewer', joined: 'Nov 2026', color: projectColors[5] },
  ]
  const projects: WorkspaceProject[] = [
    { id: 'website-redesign', key: 'WEB', name: 'Website redesign', color: projectColors[0], description: 'New marketing site on a faster CMS, with a clearer pricing page.', open: 10, done: 9, memberIds: ['mh', 'of', 'ls', 'ra', 'jm'], budget: { amount: 24000, currency: 'USD', approved: 14850, pending: 2300 }, archived: false },
    { id: 'mobile-app', key: 'APP', name: 'Mobile app v2', color: projectColors[1], description: 'Offline mode, push notifications and a new onboarding flow.', open: 18, done: 6, memberIds: ['of', 'ra', 'jm'], budget: { amount: 40000, currency: 'USD', approved: 33600, pending: 4100 }, archived: false },
    { id: 'brand-refresh', key: 'BRD', name: 'Brand refresh', color: projectColors[3], description: 'Logo, colour and type system, rolled out to every touchpoint.', open: 5, done: 14, memberIds: ['mh', 'ls'], budget: { amount: 9000, currency: 'EUR', approved: 9640, pending: 0 }, archived: false },
    { id: 'customer-portal', key: 'POR', name: 'Customer portal', color: projectColors[6], description: 'Self-service invoices, billing and support tickets for clients.', open: 9, done: 2, memberIds: ['of', 'ls', 'nk'], budget: null, archived: false },
    { id: 'internal-tooling', key: 'OPS', name: 'Internal tooling', color: projectColors[7], description: 'Scripts and dashboards for the operations team.', open: 3, done: 11, memberIds: ['ra'], budget: null, archived: true },
  ]
  const rows: [number, string, string, TaskPriority, string[], string, string[]][] = [
    [21, 'Design the new pricing page', 'todo', 'high', ['Design'], '2026-12-09', ['ls']],
    [19, 'Write copy for the About page', 'todo', 'medium', ['Content'], '2026-12-14', ['jm']],
    [25, 'Set up redirects from the old URLs', 'todo', 'medium', ['SEO'], '2026-12-18', ['ra']],
    [24, 'Cookie banner and consent settings', 'todo', 'low', ['Frontend'], '', []],
    [26, 'Newsletter signup form', 'todo', 'lowest', ['Frontend'], '', ['jm']],
    [18, 'Build the homepage hero and navigation', 'prog', 'highest', ['Frontend', 'Design'], '2026-12-02', ['ra', 'ls']],
    [17, 'Migrate blog posts to the new CMS', 'prog', 'high', ['Content'], '2026-11-28', ['jm']],
    [22, 'Image optimisation in the build', 'prog', 'medium', ['Frontend'], '2026-12-11', ['ra']],
    [15, 'Accessibility audit of all forms', 'rev', 'high', ['Research'], '2026-12-04', ['ls']],
    [20, 'Fix layout shift on product cards', 'rev', 'medium', ['Bug', 'Frontend'], '2026-12-01', ['ra']],
    [12, 'Choose the CMS and plan the migration', 'done', 'high', ['Research'], '2026-11-20', ['of']],
    [14, 'Sitemap and page inventory', 'done', 'medium', ['SEO'], '2026-11-24', ['jm']],
    [16, 'Moodboard and visual direction', 'done', 'low', ['Design'], '2026-11-26', ['ls', 'mh']],
  ]
  const tasks: Task[] = rows.map(([number, title, columnId, priority, labels, dueDate, assigneeIds]) => ({
    id: `web-${number}`, reference: `WEB-${number}`, projectId: 'website-redesign', title, columnId, priority, labels, dueDate, assigneeIds,
    description: number === 18 ? 'Build the new homepage hero and the main navigation from the approved designs.\n\nScope\n• Hero with headline, sub-copy and two calls to action\n• Sticky navigation with the Products mega-menu\n• Mobile menu below 768 px' : '',
    checklist: number === 18 ? ['Hero layout at 1440, 1024 and 375 px', 'Navigation links and active states', 'Mega-menu keyboard support', 'Mobile menu animation', 'Lighthouse performance 90 or more'].map((text, index) => ({ id: `check-${index}`, text, done: index < 3 })) : [],
    comments: number === 18 ? [{ id: 'comment-ls', authorId: 'ls', text: 'Pushed the hero spacing fix. @Rami Aziz can you check it on Safari?', time: '2 h ago' }, { id: 'comment-ra', authorId: 'ra', text: 'Looks right on Safari 18 and iOS. The mega-menu still traps focus when you tab past the last link.', time: '1 h ago' }, { id: 'comment-mh', authorId: 'mh', text: 'Thanks both. Let’s ship once the focus trap is fixed.', time: '20 min ago' }] : [],
    attachments: number === 18 ? [{ id: 'hero', name: 'hero-v3.png', size: '1.2 MB' }, { id: 'nav', name: 'nav-spec.pdf', size: '340 KB' }] : [],
  }))
  const mine: [string, string, string, TaskPriority, string][] = [
    ['BRD-19', 'Approve the final logo files', 'brand-refresh', 'high', '2026-11-30'],
    ['APP-42', 'Review the onboarding copy', 'mobile-app', 'medium', '2026-12-01'],
    ['WEB-27', 'Sign off the homepage hero', 'website-redesign', 'highest', '2026-12-04'],
    ['POR-8', 'Prepare the invoice templates', 'customer-portal', 'low', '2026-12-04'],
    ['POR-11', 'Kick-off with the client finance team', 'customer-portal', 'medium', '2026-12-05'],
    ['APP-45', 'Plan the push notification rollout', 'mobile-app', 'high', '2026-12-07'],
    ['BRD-22', 'Publish the brand guidelines PDF', 'brand-refresh', 'medium', '2026-12-10'],
  ]
  mine.forEach(([reference, title, projectId, priority, dueDate]) => tasks.push({ id: reference.toLowerCase(), reference, title, projectId, priority, dueDate, columnId: 'todo', assigneeIds: ['mh'], labels: [], description: '', checklist: [], comments: [], attachments: [] }))
  const expenses: Expense[] = [
    { id: 'ex-1', projectId: 'website-redesign', date: '2026-12-01', category: 'Contractors', description: 'Copywriter: homepage and pricing', authorId: 'jm', amount: 2000, status: 'Pending', receipt: 'copywriter-invoice.pdf', reason: '' },
    { id: 'ex-2', projectId: 'website-redesign', date: '2026-12-01', category: 'Software', description: 'Figma organisation seats (5)', authorId: 'ls', amount: 900, status: 'Approved', receipt: 'figma-invoice.pdf', reason: '' },
    { id: 'ex-3', projectId: 'website-redesign', date: '2026-11-30', category: 'Software', description: 'Domain renewals', authorId: 'ra', amount: 100, status: 'Pending', receipt: '', reason: '' },
    { id: 'ex-4', projectId: 'website-redesign', date: '2026-11-28', category: 'Other', description: 'Usability test incentives (8 people)', authorId: 'ls', amount: 200, status: 'Pending', receipt: 'incentives.pdf', reason: '' },
    { id: 'ex-5', projectId: 'website-redesign', date: '2026-11-27', category: 'Marketing', description: 'Stock photography licence', authorId: 'jm', amount: 340, status: 'Approved', receipt: 'licence.pdf', reason: '' },
    { id: 'ex-6', projectId: 'website-redesign', date: '2026-11-25', category: 'Software', description: 'BrowserStack, annual plan', authorId: 'ra', amount: 1490, status: 'Approved', receipt: 'browserstack.pdf', reason: '' },
    { id: 'ex-7', projectId: 'website-redesign', date: '2026-11-22', category: 'Travel', description: 'Client workshop: train and hotel', authorId: 'of', amount: 612.4, status: 'Approved', receipt: 'travel.pdf', reason: '' },
    { id: 'ex-8', projectId: 'website-redesign', date: '2026-11-20', category: 'Hardware', description: '4K test monitor', authorId: 'ra', amount: 480, status: 'Rejected', receipt: 'monitor.pdf', reason: 'Use the studio monitor in room 2.' },
  ]
  return {
    ready: true, error: '',
    workspace: { id: 'atlas-studio', name: 'Atlas Studio', slug: 'atlas-studio' }, members, projects, tasks, expenses,
    columns,
    invitations: [{ id: 'invite-sara', email: 'sara@northwind.io', role: 'Member', status: 'Pending', expires: 'Dec 7' }, { id: 'invite-tim', email: 'tim.k@freelance.dev', role: 'Viewer', status: 'Pending', expires: 'Dec 8' }] as Invitation[],
    profile: { name: 'Maya Haddad', email: 'maya@atlasstudio.co', role: 'Owner' as Role, notifications: { assignments: true, mentions: true, comments: false, dueDates: true, budgets: true }, emailDigest: true },
    notifications: [
      { id: 'n1', authorId: 'of', text: 'Omar Farah assigned you to WEB-27 Sign off the homepage hero', time: '12 min ago', read: false, projectId: 'website-redesign', reference: 'WEB-27' },
      { id: 'n2', authorId: 'ls', text: 'Lina Saab mentioned you in WEB-15: “@Maya Haddad can you check the error messages?”', time: '1 h ago', read: false, projectId: 'website-redesign', reference: 'WEB-15' },
      { id: 'n3', authorId: '', text: 'Mobile app v2 has used 84% of its budget (USD 33,600 of 40,000)', time: '3 h ago', read: false, projectId: 'mobile-app', reference: '' },
      { id: 'n4', authorId: 'ra', text: 'Rami Aziz commented on WEB-18 Build the homepage hero and navigation', time: 'Yesterday', read: true, projectId: 'website-redesign', reference: 'WEB-18' },
    ],
  }
}
