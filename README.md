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

The frontend is a Vite single-page application hosted on Netlify. The GitHub Actions workflow builds it with Node.js 22 and `npm ci`, then deploys the `dist` directory. Disable Netlify's automatic Git builds for the staging site; GitHub Actions must be the only deployment mechanism.

### Configure the staging API

TL-105 is merged into `main`. The frontend uses the typed API client and its contract paths already include `/api/v1`; it does not use per-endpoint URL or HTTP-method environment variables. Copy `.env.example` to `.env.local`. Set `VITE_API_BASE_URL` to the backend origin for a separate API host, or leave it empty when the API is served from the same origin. This is a public build-time setting, not a secret; never put credentials or tokens in a `VITE_*` variable.

For CI deployments, configure `VITE_API_BASE_URL` as a variable in the GitHub `staging` environment when a separate backend origin is needed. The workflow injects it into the build; the value may be empty for same-origin API requests.

### Configure Netlify and GitHub

1. Create or select the Netlify site for staging. The frontend domain and cookie/CORS setup depend on the still-pending TL-111 same-site decision; do not assume the Netlify default hostname satisfies it.
2. In GitHub, create an environment named `staging`.
3. Add `NETLIFY_SITE_ID` as an environment variable and `NETLIFY_AUTH_TOKEN` as an environment secret. Add `VITE_API_BASE_URL` as an environment variable if the backend is hosted separately.

The Netlify token is passed to the CLI through the `NETLIFY_AUTH_TOKEN` environment variable from GitHub Secrets; it must not be printed or stored in source. The exact frontend domain, backend CORS policy, and cookie attributes remain subject to TL-111 and backend configuration.

### Deploy to staging

Push or merge changes to `main` to run **Deploy staging**. The workflow builds with mocks explicitly disabled and deploys to Netlify. Its deployment job only runs on `main`; feature-branch pushes do not deploy. A manual workflow dispatch is also available, but is likewise restricted to `main`.

`netlify.toml` is at the repository root, where Netlify reads it during deployment. Its build configuration publishes `dist`, and its SPA redirect rewrites unmatched paths to `/index.html` so client-side routes load on refresh. If TL-111 chooses a `/api/*` proxy, add that specific redirect before the `/*` SPA fallback and use only a destination confirmed by that decision; no proxy destination is configured here.

### Same-site setup still required

TL-111's same-site decision is still pending. Confirm its chosen domain arrangement and any required API routing, then configure the Netlify domain and backend CORS/cookie settings to match. No same-site configuration or successful staging deployment is claimed until that decision and the required platform settings are in place.

## Scripts

| Script              | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `npm run dev`       | Start the Vite dev server                                  |
| `npm run build`     | Typecheck, then build for production                       |
| `npm run lint`      | Run ESLint over the repository                             |
| `npm test`          | Run the Vitest suite (API client, mocks, production build) |
| `npm run typecheck` | Typecheck the app and the tools/tests configs              |
| `npm run api:types` | Regenerate `src/apis/schema.d.ts` from `openapi.yaml`      |

## Design system

Tailwind CSS v4 with every design decision expressed as tokens in `src/styles/tokens.css`, taken from the Taskline design file: navy and gold brand colours, surfaces, ink text colours, feedback and workflow colours with soft tints, the Inter type scale (display/title/h2/body/sm/cap), radii (controls 8px, menus 10px, cards 12px, dialogs 16px, pills fully round) and three navy-tinted shadows. Statuses map to `todo` / `in-progress` / `in-review` / `done`; priorities have one colour per API value, `lowest` to `highest`. Components use token-backed utilities only — no hard-coded colours, font families or radii outside `tokens.css`. Light theme only for now; the design file holds the dark values.

Reusable components live in `src/components/ui`: Button, IconButton, Input, Textarea, Select, Checkbox, Avatar, AvatarGroup, Badge, Modal, Drawer, Dropdown, Tooltip, Toast, Skeleton and EmptyState. Interactive components are built on Radix primitives and sonner.

Accessibility: every control has a visible focus ring and accessible name; Modal and Drawer trap focus and return focus to the element that opened them; toasts and all badge/status colours meet WCAG AA contrast; menu highlight states are clearly visible.

A component showcase is available at `/dev/components` **in development only**. The route and its chunk are excluded from production bundles.

## API contract and client

`openapi.yaml` is a provisional OpenAPI 3.1 draft (JSON is valid YAML). TL-102 has not merged into this repository. The draft covers authentication, workspaces, members, projects, columns, tasks, task moves, task comments, budgets and expenses. Replace it with Karine's TL-102 file **unchanged** when that merges. Raise disagreements in her PR, then adapt client calls, mocks and tests to the agreed contract rather than editing only a local copy.

`api:types` generates `src/apis/schema.d.ts` using openapi-typescript. The shared client in `src/apis/client.ts` constrains paths, methods, path parameters, request bodies, query filters and response envelopes to those types. `src/apis/client.typecheck.ts` contains positive and negative compile-time checks. `src/types/apiTypes.ts` exposes the project screen's aliases; there is no duplicate handwritten model file.

Successful responses retain `{ data }`; lists retain `{ data, meta }`. List queries accept typed `page`, `perPage` and resource-specific filters. `src/services/projectsApi.ts` unwraps the envelopes and collects pages for the current screen. API failures become `ApiError` with `status`, `code`, `message` and optional `fields` from `{ error: { code, message, fields } }`. The project form displays server field errors.

The access token stays in memory. Set it with `api.setAccessToken(session.data.accessToken)` after login. Cookies are included for refresh. `/me` refreshes on a 401; only login, refresh and logout skip automatic refresh. Concurrent 401s share one refresh. A request remembers its session version, so a late 401 uses an already-updated token without another refresh. Each request retries at most once. Refresh 401/403 or a retried 401 signs out once per session. Network errors, 5xx responses and malformed refresh responses propagate without discarding the token. No automatic offline loop runs; a later explicit request can retry. An in-flight refresh cannot restore a signed-out session. Sign-out emits `auth:signout` and clears the project screen.

## In-memory mocks and tests

`src/apis/mocks/resources` contains explicit MSW handlers grouped by resource. They share the db in `src/apis/mocks/db.ts` and validation/envelope helpers. The application does not load the contract at runtime. Adding a contract operation requires adding a real handler; the Vitest coverage test compares all contract methods and paths against registered handlers and fails for missing, duplicate or extra operations. A final API-only fallback returns a typed 500 for unimplemented calls.

Atlas Studio has three members, one Website redesign project, four columns, twelve tasks, a comment, a USD budget and expenses. Writes persist in memory and reset on reload. Test setup imports `resetDb` directly from the db module. Done columns have `isDone`; project task counts and progress are derived from tasks and these columns on every read. Moving or deleting tasks updates the next project response. A populated column cannot be deleted (409).

The tests exercise actual validation, permissions/session expiry, missing resources, conflicts, pagination, task moves, comments and financial writes. There is no `X-Mock-Error` shortcut. Client tests use controlled responses to cover network failures and refresh races. The production test invokes a real Vite build with `VITE_USE_MOCKS=true` and checks that neither the worker nor mock code ships. Tests/tooling have a separate Node-enabled `tsconfig.tools.json`; the app config only includes browser types.

## TypeScript compatibility and coordination

openapi-typescript 7.13.0 declares a TypeScript 5.x peer dependency and uses the JavaScript compiler API (`ts.factory`), so the repository uses TypeScript 5.9.3. Habib's agreement on this shared compiler choice is still required; it is not implied by passing tests.

The agreed merge order is #3 (design system), then #2 (Ali), then #4 (Habib); each later branch rebases on main after the previous one merges. Confirm the order and the compiler choice at standup. Do not merge the competing PRs into this branch or claim agreement before the others respond.

The active workspace is currently `atlas-studio` in `src/apis/index.ts`. Replace that constant when workspace selection is implemented. The app currently has a project screen at `/`; other resources are ready for later screens.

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


## TL-130 comments, mentions and attachments

This branch builds on TL-122's task panel. Open `/projects/website-redesign/tasks/WEB-18` with `VITE_USE_MOCKS=true`. TaskDiscussion reuses the core UI components and React Hook Form/Zod; the Textarea now explicitly types its React 19 ref for cursor placement and form registration.

Typing `@` filters project members. Arrow keys and Enter/Tab choose a person; Escape dismisses the picker before closing the drawer. The editor displays the person's name and tracks its selected identity, serializing mentions as `@[name](userId)`. Editing a selected name removes its identity metadata. Comments render as escaped text with highlighted mention names. New comments appear optimistically; failed requests remove the temporary comment and preserve the draft for retry. Only the author sees edit/delete controls, with ownership also enforced by MSW. Viewers can comment, including editing/deleting their own comments, but cannot upload.

The history filter offers All, Comments and Activity. Comments, attachments and activity refetch when the window regains focus and every 30 seconds while the panel is mounted. Concurrent refetches are coalesced; results started before a write cannot erase optimistic or confirmed changes. Cleanup stops polling and aborts reads/uploads. No WebSocket connection is used.

Uploads support JPEG, PNG, WebP, GIF, AVIF, PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX and ZIP, up to 10 MiB per file. Empty, oversized, unsupported, mismatched extension/MIME and mismatched signature files are refused before an upload request. MSW repeats validation. File selection and drag/drop share the upload flow. Real XHR upload byte events provide progress through the shared API client's existing credentials and refresh/retry handling; percentages are not simulated in production code. Images use authenticated blob thumbnails; other files use icons. Downloads use authenticated blob responses, and object URLs are revoked when no longer needed.

The provisional frontend contract adds comment edit/delete, task attachment list/upload/download and activity list operations. They are backed by the existing centralized MSW store, with file bytes kept separately from attachment metadata. Task field changes, moves, archiving, comments and uploads record activity. These operations still need reconciliation with the agreed backend contract and real API verification. No backend or database was added. The branch includes the TL-122 dependency until that PR merges.

`npm run test:discussion` runs mention/file validation, API permissions, discussion UI and upload transport regressions. The UI upload tests adapt jsdom's Node/browser FormData realm boundary via a fetch transport; separate XHR tests verify real byte-event callbacks, credentials, aborts and refresh retries. Use `npm test` for the complete suite. Physical browser/device visual and file-picker checks remain pending when browser access is unavailable.
