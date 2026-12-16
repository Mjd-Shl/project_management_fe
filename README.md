# Aforium Projects

React, TypeScript and Vite workspace frontend for the Aforium project management app.

## Run locally

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local`. Set `VITE_USE_MOCKS=true` for development without a backend. Mocking requires both `import.meta.env.DEV` and this flag. The worker starts before React. Production builds never start MSW, exclude the mock code, and remove `mockServiceWorker.js` from the output, even with the flag set to true.

## TL-119 board drag and drop

Open `/projects/website-redesign/board` with `VITE_USE_MOCKS=true`. Drag the grip on a card or column using a mouse; on touch, hold the grip briefly before moving. Keyboard: focus a grip, press Space, use Up/Down for card order and Left/Right to change columns (or reorder columns), then Space to drop or Escape to cancel. Normal page scrolling remains available outside the touch grips. Viewers have no drag handles.

The UI updates optimistically on drop, saves through the typed API client/MSW, and restores the previous order with a toast on failure. Ordering saves are serialized. Original elements stay in place while the overlay moves, and auto-scroll is restricted to the board. Mock ordering survives a board remount/refetch; the existing MSW seed resets on a full browser reload.

**Contract alignment pending TL-121:** this branch follows the TL-119 ticket with an explicitly approved provisional contract: `POST /api/v1/tasks/{taskId}/move` takes `{ columnId, beforeId, afterId }`; `PATCH /api/v1/projects/{projectId}/columns/order` takes `{ columnIds }` containing every project column exactly once. `beforeId` names the following task (insert before it); `afterId` names the preceding task (insert after it). Null represents a column boundary; an unanchored move appends. Mocks reject foreign/self/stale neighbors and invalid column sets before mutating state.

Backend `main` currently documents `PATCH /tasks/{taskId}/move` with `{ columnId, position }` and has no column-order operation. The ticket-shaped schemas and MSW handlers here are provisional, not a claim that backend main already supports them. Confirm the agreed contract, regenerate types and adapt the isolated board API boundary before real API verification after TL-121. No backend changes are included.

`npm run test:board` runs the board API, component, ordering and actual dnd-kit sensor tests. Browser/device checks remain necessary for painted drag appearance and physical touch behavior; DOM geometry tests do not replace those checks.

## Project task table

Open `/projects/website-redesign/tasks` to view a project's tasks as a sortable, filterable table. Filters and sorting are represented in the URL query string, passed to the typed task API, and applied by the MSW handler; they survive refresh and browser history navigation. Rows navigate to the task reference route; task details are reserved for TL-122. The query contract prepares the table for the TL-125 backend implementation.

## Staging build and deployment

Staging is hosted on Vercel in the `taskline-staging` project at [https://taskline-staging.vercel.app](https://taskline-staging.vercel.app). The frontend is a Vite single-page application. Its API runs on Railway; the browser calls relative `/api` paths on the staging domain, and the Vercel rewrite in `vercel.json` forwards those requests to the Railway staging API. This same-site routing preserves the TL-111 authentication and cookie setup without browser-side cross-origin API calls.

### Environment variables

- Keep `VITE_API_BASE_URL` empty on staging so the frontend requests `/api` on its own domain. Vercel forwards those requests to Railway.
- Set `VITE_USE_MOCKS=false` on staging.
- These are public build-time settings; never put credentials or tokens in a `VITE_*` variable. For local development, copy `.env.example` to `.env.local`; set `VITE_USE_MOCKS=true` only when intentionally developing with mocks.

### Configure Vercel

1. Connect the GitHub repository to Vercel and create or select the `taskline-staging` project.
2. Select `main` as the production deployment branch.
3. Configure the framework preset as **Vite**.
4. Set the build command to `npm run build`.
5. Set the output directory to `dist`.
6. Configure the Production environment variables: leave `VITE_API_BASE_URL` empty and set `VITE_USE_MOCKS` to `false`.
7. Deploy, then verify the staging page loads, a client-side deep link works after refresh, and API requests use same-domain `/api` paths.

Once the repository is connected to the Vercel project, every merge to `main` triggers an automatic Vercel deployment. Automatic deployments depend on that repository connection and the `main` production-branch setting; this repository configuration alone does not establish that the project is connected or that a deployment is live.

## Scripts

| Script              | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                                  |
| `npm run build`     | Typecheck, then build for production                       |
| `npm run lint`      | Run ESLint over the repository                             |
| `npm test`          | Run the Vitest suite (API client, mocks, production build) |
| `npm run typecheck` | Typecheck the app and the tools/tests configs              |
| `npm run api:types` | Regenerate `src/types/api/schema.d.ts` from `openapi.yaml`      |

## Design system

Tailwind CSS v4 with every design decision expressed as tokens in `src/styles/tokens.css`, taken from the Taskline design file: navy and gold brand colours, surfaces, ink text colours, feedback and workflow colours with soft tints, the Inter type scale (display/title/h2/body/sm/cap), radii (controls 8px, menus 10px, cards 12px, dialogs 16px, pills fully round) and three navy-tinted shadows. Statuses map to `todo` / `in-progress` / `in-review` / `done`; priorities have one colour per API value, `lowest` to `highest`. Components use token-backed utilities only â€” no hard-coded colours, font families or radii outside `tokens.css`. Light theme only for now; the design file holds the dark values.

Reusable components live in `src/components/ui`: Button, IconButton, Input, Textarea, Select, Checkbox, Avatar, AvatarGroup, Badge, Modal, Drawer, Dropdown, Tooltip, Toast, Skeleton and EmptyState. Interactive components are built on Radix primitives and sonner.

Accessibility: every control has a visible focus ring and accessible name; Modal and Drawer trap focus and return focus to the element that opened them; toasts and all badge/status colours meet WCAG AA contrast; menu highlight states are clearly visible.

A component showcase is available at `/dev/components` **in development only**. The route and its chunk are excluded from production bundles.

## Workspaces

A user with no workspace lands on `/welcome` (create-your-first-workspace), which also takes optional teammate emails; invitees join as members. Each workspace's dashboard lives at `/w/:workspaceId`, and the sidebar switcher navigates between them. `/w/:workspaceId/settings` holds rename and delete: owners and admins can rename, only owners can delete, and members and viewers see the name read-only. Deleting asks the user to type the workspace name to confirm, then lands them in their next workspace, or back on `/welcome` if it was their only one. Workspace roles come from the API (`OWNER`/`ADMIN`/`MEMBER`/`VIEWER`, `src/services/workspaces/workspaceRoles.ts` maps them to UI actions); the server remains the authority and the UI only hides what a role cannot do. `role` is optional on `Workspace`: when the API does not send it, the UI falls back to the read-only view instead of crashing.

Invitations follow the backend contract: `POST /workspaces/{workspaceId}/invitations` takes `{ email, role }` for **one person per request** and answers 201 with the invitation; the frontend sends one request per address with `role: "MEMBER"` and reports how many worked. The create/rename workspace operations match the backend's `openapi.yaml`; `DELETE /workspaces/{workspaceId}` and the caller's `role` on workspace responses are **requested backend additions** (raised with the backend team) and remain provisional until TL-102 settles them.

## API contract and client

`openapi.yaml` is a provisional OpenAPI 3.1 draft (JSON is valid YAML). TL-102 has not merged into this repository. The draft covers authentication, workspaces, members, projects, columns, tasks, task moves, task comments, budgets and expenses. Replace it with Karine's TL-102 file **unchanged** when that merges. Raise disagreements in her PR, then adapt client calls, mocks and tests to the agreed contract rather than editing only a local copy.

`api:types` generates `src/types/api/schema.d.ts` using openapi-typescript. The shared client in `src/apis/client.ts` constrains paths, methods, path parameters, request bodies, query filters and response envelopes to those types. `src/apis/client.typecheck.ts` contains positive and negative compile-time checks. `src/types/api/apiTypes.ts` exposes the project screen's aliases; there is no duplicate handwritten model file.

Successful responses retain `{ data }`; lists retain `{ data, meta }`. List queries accept typed `page`, `perPage` and resource-specific filters. `src/apis/projects/projectsApi.ts` unwraps the envelopes and collects pages for the current screen. API failures become `ApiError` with `status`, `code`, `message` and optional `fields` from `{ error: { code, message, fields } }`. The project form displays server field errors.

The access token stays in memory. Set it with `api.setAccessToken(session.data.accessToken)` after login. Cookies are included for refresh. `/me` refreshes on a 401; only login, refresh and logout skip automatic refresh. Concurrent 401s share one refresh. A request remembers its session version, so a late 401 uses an already-updated token without another refresh. Each request retries at most once. Refresh 401/403 or a retried 401 signs out once per session. Network errors, 5xx responses and malformed refresh responses propagate without discarding the token. No automatic offline loop runs; a later explicit request can retry. An in-flight refresh cannot restore a signed-out session. Sign-out emits `auth:signout` and clears the project screen.

## In-memory mocks and tests

`src/apis/mocks/resources` contains explicit MSW handlers grouped by resource. They share the db in `src/apis/mocks/db.ts` and validation/envelope helpers. The application does not load the contract at runtime. Adding a contract operation requires adding a real handler; the Vitest coverage test compares all contract methods and paths against registered handlers and fails for missing, duplicate or extra operations. A final API-only fallback returns a typed 500 for unimplemented calls.

Atlas Studio has three members, one Website redesign project, four columns, twelve tasks, a comment, a USD budget and expenses. Writes persist in memory and reset on reload. Test setup imports `resetDb` directly from the db module. Done columns have `isDone`; project task counts and progress are derived from tasks and these columns on every read. Moving or deleting tasks updates the next project response. A populated column cannot be deleted (409).

The tests exercise actual validation, permissions/session expiry, missing resources, conflicts, pagination, task moves, comments and financial writes. There is no `X-Mock-Error` shortcut. Client tests use controlled responses to cover network failures and refresh races. The production test invokes a real Vite build with `VITE_USE_MOCKS=true` and checks that neither the worker nor mock code ships. Tests/tooling have a separate Node-enabled `tsconfig.tools.json`; the app config only includes browser types.

## TypeScript compatibility and coordination

openapi-typescript 7.13.0 declares a TypeScript 5.x peer dependency and uses the JavaScript compiler API (`ts.factory`), so the repository uses TypeScript 5.9.3. Habib's agreement on this shared compiler choice is still required; it is not implied by passing tests.

The agreed merge order is #3 (design system), then #2 (Ali), then #4 (Habib); each later branch rebases on main after the previous one merges. Confirm the order and the compiler choice at standup. Do not merge the competing PRs into this branch or claim agreement before the others respond.

There is no ambient "active workspace" state: every page derives its workspace from the URL. Workspace pages use `/w/:workspaceId`, and project pages (`/projects/:projectId/â€¦`) fetch the project first and take its `workspaceId` field, so deep links and reloads work in any workspace. `/` redirects to the user's workspace dashboard (or to `/welcome` when they have none).

## TL-141 expenses

Open `/projects/website-redesign/expenses` with `VITE_USE_MOCKS=true`. The Expenses tab reuses the merged project shell and existing core components. List and Calendar remain unavailable until their pages merge; no code was imported from unmerged branches.

Amounts and budget totals in the provisional mock contract are integer cents. The form displays the project budget currency and supports two decimal places. Remaining is budget minus approved and pending spending; rejected expenses are excluded. With no budget/currency configured, logging is disabled rather than assuming a currency. URL filters are `status`, `category`, `from`, `to` (inclusive) and `loggedBy`; unrelated query parameters are preserved. Categories are Software, Hardware, Travel, Contractors, Marketing and Other. Expense fields use `amountCents`, `spentOn` and `note`; statuses are `PENDING`, `APPROVED` and `REJECTED`.

The existing MSW seed provides pending, approved, rejected, owned and other-member expenses. Only the logged-in member's pending expenses can be edited/deleted; the mocks enforce this independently of visible controls. Viewers and archived projects are read-only. Mock session identity comes from `session.userId`, returned by the existing mock profile endpoint.

Optional JPEG/PNG/WebP/PDF receipts are limited to 10 MB and checked for extension, MIME type, size and file signatures before saving. The expense is created or updated first, then the file is uploaded as multipart FormData to `POST /expenses/{id}/receipt`. Expense responses contain receipt metadata only. Visible rows download receipts through the authenticated API client at `GET /expenses/{id}/receipt`, create blob URLs for thumbnails/downloads, and revoke those URLs on cleanup. A failed upload can be retried without creating a duplicate expense. MSW stores file bytes separately from expense records. Real backend integration remains unverified.

The phone layout caps the filter/summary header, offers collapsible filters, and keeps the list in a separate scrolling container. Automated DOM tests check the containment classes; physical device/browser scrolling and visual checks remain separate.

Use `npm run test:expenses` for expense validation, receipt, API/MSW and page tests, or `npm test` for the full suite. Requires Node >=22.22.2. No backend or database was added.


## TL-122 task detail panel

Open a board card or share `/projects/website-redesign/tasks/WEB-18`. The task route keeps the board mounted behind the existing Drawer. Escape returns to the board (including its query parameters) and focuses the originating card, with the board region as a fallback when a card was archived. Missing tasks and loading failures have explicit states.

Title and description use React Hook Form and Zod. Each field saves separately with saving, saved and retry feedback. Submitted fields alone are applied from responses so independent saves cannot overwrite each other. Per-field locks survive closing/reopening the panel; board generation checks discard changes from an earlier project load. Task writes disable board manipulation for that task until they finish. Viewers and archived projects are read-only, with permissions also enforced by MSW.

Descriptions render through react-markdown with `skipHtml`, its default URL sanitizer and no raw HTML plugin. The panel reuses core controls for project column/status moves, priority, due date, multiple assignees, workspace labels, checklist editing and task archiving.

The provisional frontend contract/MSW now includes partial task metadata updates, task archive and workspace label list/create operations. These additions are mock integration scaffolding, not a claim that the backend supports them. Reconcile paths, field names and responses with the agreed backend contract before real integration. Archived tasks stay in the mock store but are excluded from task lists and project totals. Workspace label creation deduplicates names without regard to case. Existing move requests remain unchanged.

Run `npm run test:task` for panel and task API regressions, or `npm test` for the full suite. Real API verification and physical browser/device visual checks remain separate.


## TL-142 expense approvals and CSV export

Run locally with `VITE_USE_MOCKS=true` and `VITE_MOCK_ROLE=Owner` or `Admin` to review expenses. `Member` and `Viewer` hide approval/rejection/export actions. Pending expenses offer Approve and an inline Reject form with a required reason. A successful API decision refreshes the list and project-wide budget totals without reloading the page. The Waiting for approval shortcut selects `status=PENDING` while preserving the other filters.

Export CSV downloads the API response for the current status, category, date range, and logged-by filters, including all matching rows across pages. Changing filters cancels an in-progress download. The mock CSV writer quotes commas/newlines/quotes and escapes spreadsheet formulas. Export failures remain on the page and can be retried.


**Backend integration is pending.** These are provisional frontend/MSW contract additions in the existing `openapi.yaml`, not implemented backend endpoints:

| Operation | Endpoint |
| --- | --- |
| Approve | `POST /api/v1/expenses/{expenseId}/approve` |
| Reject | `POST /api/v1/expenses/{expenseId}/reject`, body `{ reason }` (trimmed, 1 to 2,000 characters) |
| CSV | `GET /api/v1/projects/{projectId}/expenses.csv`, same filters as the list, returns `text/csv` |

The expense list additionally returns optional `meta.permissions: { canReview, canExport }` and rejected expenses expose `rejectReason`. The frontend denies review/export when flags are absent; ordinary `canEdit` does not grant review permission. The real backend must derive these flags from workspace ownership/admin membership and independently enforce every review/export request. The mocks perform those checks and enforce pending-only decisions, required rejection reasons, archived-project read-only state.

`npm run test:expense-reviews` checks UI acceptance criteria, API permissions/persistence, filters, CSV escaping. `npm test` runs the complete suite.
## TL-135 global search

Ctrl+K, Cmd+K, and the search control in the projects/project headers open a shared command palette. It searches project names/keys, task titles, and references such as `WEB-18`. Results are grouped into Projects and Tasks; every task includes its project name. Arrow keys select across both groups, Enter opens the result, and Escape closes the palette and restores focus.

Typing immediately displays "Searching..." and hides the previous results. Search requests wait 250 ms after the last change. Changing the query or closing cancels both the timer and active request; response versions also prevent a cancelled or out-of-order response from replacing the current results. Errors can be retried. Blank queries do not send search requests.

Selecting a result (or pressing Enter after a completed search with no results) remembers the query. The last five unique queries are stored in `sessionStorage`, scoped by workspace and the signed-in `/me` user ID. They survive reloads in the same tab, are shown for an empty input, can be cleared, and are cleared for the active account on `auth:signout`. Storage failures never prevent searching. Search terms are not written to localStorage.

The backend does not exist yet for this feature. `GET /api/v1/workspaces/{workspaceId}/search?q=...` is a provisional addition to the existing OpenAPI contract and centralized MSW handlers. The mock excludes archived projects/tasks and limits results to projects containing the current member, with at most ten results per group. The real backend must enforce workspace/project access and return `{ data: { projects, tasks } }` matching the generated schema. The frontend does not download all projects/tasks or scrape pages to search them. `/me` is fetched when opening to identify the owner of recent searches.

Use `VITE_USE_MOCKS=true` locally. `npm run test:search` covers debounce timing, out-of-order responses, keyboard/mouse navigation, real route/API integration, access filtering, and session history. Search follows the active workspace route or the workspace of the current project. Switching workspaces remounts the palette and scopes search history to that workspace.

## TL-130 comments, mentions and attachments

This branch builds on TL-122's task panel. Open `/projects/website-redesign/tasks/WEB-18` with `VITE_USE_MOCKS=true`. TaskDiscussion reuses the core UI components and React Hook Form/Zod; the Textarea now explicitly types its React 19 ref for cursor placement and form registration.

Typing `@` filters project members. Arrow keys and Enter/Tab choose a person; Escape dismisses the picker before closing the drawer. The editor displays the person's name and tracks its selected identity, serializing mentions as `@[name](userId)`. Editing a selected name removes its identity metadata. Comments render as escaped text with highlighted mention names. New comments appear optimistically; failed requests remove the temporary comment and preserve the draft for retry. Edited comments are marked using editedAt. Closing a panel opened from the board, list or calendar returns to that view with its query filters preserved. Only the author sees edit/delete controls, with ownership also enforced by MSW. Viewers can comment, including editing/deleting their own comments, but cannot upload.

The history filter offers All, Comments and Activity. Comments, attachments and activity refetch when the visible window regains focus and every 30 seconds while the panel is mounted. Background tabs pause refreshes; becoming visible refreshes the data. The current user is loaded once per task panel, with failed identity requests remaining retryable. Concurrent refetches are coalesced; results started before a write cannot erase optimistic or confirmed changes. Cleanup stops polling and aborts reads/uploads. No WebSocket connection is used.

Uploads support JPEG, PNG, WebP, GIF, PDF, DOCX, XLSX, PPTX and ZIP, up to 10 MiB per file. Empty, oversized, unsupported, mismatched extension/MIME and mismatched signature files are refused before an upload request. MSW repeats validation. File selection and drag/drop share the upload flow. Real XHR upload byte events provide progress through the shared API client's existing credentials and refresh/retry handling; percentages are not simulated in production code. Image thumbnails download through the authenticated client only when their rows enter the viewport; a Load preview button is available if visibility observation is unavailable. Other files use icons. Downloads use authenticated blob responses, and object URLs are revoked when no longer needed.

The provisional frontend contract adds comment edit/delete, task attachment list/upload/download and activity list operations. They are backed by the existing centralized MSW store, with file bytes kept separately from attachment metadata. Task field changes, moves, archiving, comments and uploads record activity. These operations still need reconciliation with the agreed backend contract and real API verification. No backend or database was added. TL-122 is inherited from main; this branch adds only the discussion and attachment features.

`npm run test:discussion` runs mention/file validation, API permissions, discussion UI and upload transport regressions. The UI upload tests adapt jsdom's Node/browser FormData realm boundary via a fetch transport; separate XHR tests verify real byte-event callbacks, credentials, aborts and refresh retries. Use `npm test` for the complete suite. Physical browser/device visual and file-picker checks remain pending when browser access is unavailable.

TL-128 integration: BUDGET_ALERT notifications should open /projects/:id/expenses. Notification UI, polling, unread counts, and read actions belong to TL-128 and are excluded here.

### TL-142 review answers and integration notes

- Hiding review buttons only guides the user. The backend must authenticate the caller, check their owner/admin role in the expense's workspace, and reject unauthorized direct requests with 403. The mock enforces that rule independently of the UI.
- Spreadsheet software can execute exported user text as a formula, potentially following attacker-controlled links or exposing data. CSV quoting alone does not prevent this. The mock neutralizes formula prefixes and quotes every cell; TL-140 must apply the same protection when the backend generates the real CSV.
- React state updates take effect on a later render. Two quick submissions could both see the old `reviewing` value. `reviewLock` changes synchronously, so the second submission exits before another request starts. The backend must also enforce pending-only decisions.

The mock CSV follows TL-140's columns: date, category, amount, currency, status, logged by, approved by, and note. It records the approving member for new mock approvals. Seeded approved expenses have no known approver and export a blank cell rather than an invented name.

Backend coordination remains pending: Karine must confirm the optional expense-list `meta.permissions` flags and reconcile the expense model with TL-139 (`amountCents`, `spentOn`, `status`, `rejectReason`) before real API integration. Missing permission flags continue to hide review/export actions. Hassan's TL-128 should route budget alerts to the Expenses tab as described above; these notes do not imply team agreement.
