# Application types

All application types belong in `src/types`; ESLint enforces this.
Group types by feature, keeping its data, state, form values, and component
props together. Add types to an existing feature module rather than creating
a mirror file for every component, hook, page, or service.

| Module | Responsibility |
| --- | --- |
| `auth.ts` | Session state, authentication forms, and layout props |
| `ui.ts` | Shared UI props, badge variants, and showcase props |
| `projects.ts` | Project lists, cards, dialogs, forms, and responses |
| `workspaces.ts` | Workspace state, switcher, dashboard, and settings |
| `board.ts` | Board data, columns, cards, drag state, layout, and calendar |
| `tasks.ts` | Task details, editing, and tables |
| `myTasks.ts` | My Tasks data, groups, provider, and context |
| `taskDiscussion.ts` | Comments, attachments, mentions, and uploads |
| `expenses.ts` | Expenses, budgets, receipts, filters, and forms |
| `search.ts` | Search results and component props |
| `icons.ts` | Icon type exports |
| `api/` | Generated schema, common API aliases, client utilities, and mock types |

Use `import type` directly from the relevant module. Split a feature into
multiple files only when it develops substantial, distinct responsibilities.
