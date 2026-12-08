# Aforium Projects

React, TypeScript and Vite workspace frontend for the Aforium project management app.

## Run locally

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local`. Set `VITE_USE_MOCKS=true` for development without a backend. Mocking requires both `import.meta.env.DEV` and this flag. The worker starts before React. Production builds never start MSW, exclude the mock code, and remove `mockServiceWorker.js` from the output, even with the flag set to true.

Use Node 22.22.2 (`.nvmrc`) or a compatible newer runtime; `package.json` declares the minimum. The installed jsdom release specifically supports Node `^22.22.2 || ^24.15.0 || >=26.0.0`.

## Backend authentication contract

`openapi.yaml` is copied unchanged from `project_management_be` main at commit `89920df24d8557be0ab9cb42754fccfab811a495`. Regenerate `src/apis/schema.d.ts` with `npm run api:types`. The backend spec uses server-relative paths; `src/apis/contract.ts` adds `/api/v1` for existing client call sites.

Session restoration calls `POST /api/v1/auth/refresh`, stores its access token in memory, then authenticates `GET /api/v1/me` before publishing the restored user. Logout/newer-login version checks also cover the profile request. Field errors support backend strings and older mock arrays. Signup and reset require at least eight characters; the previously requested number/special-character rules remain frontend policy and are not enforced by backend main.

Explicit logout clears the in-memory token and private workspace state immediately. `localStorage` stores only `taskline.logout-intent` (`pending` or `signed-out`), never tokens, credentials or user data. This marker prevents automatic restoration after reload, including when server logout fails. Pending invalidation retries on connectivity recovery, session startup and before an explicit login/signup; requests share one logout promise. A new login/signup waits for pending invalidation and removes the marker only after success. Other tabs respond to the sign-out marker through storage events. If browser storage is unavailable, suppression works in the current tab but cannot be guaranteed across a reload; server invalidation still requires network access.

Invitation acceptance checks the authenticated session's email against the current invitation, normalizing case and outer whitespace. Editable profile data cannot authorize acceptance. The local action rejects missing identities, mismatches, cancelled/consumed records and unknown tokens, and records successful acceptance. This is prototype frontend enforcement; real invitation acceptance and account eligibility must also be enforced by the backend.

The current backend register controller returns a session envelope, while its OpenAPI register response documents a user-only envelope. Registration accepts the session when present, otherwise logs in after the user-only result. This upstream discrepancy is not silently edited in the copied contract.

The unrelated TL-105 product models and handlers are still prototypes: `prototype-schema.d.ts` and `mocks/prototype-operations.json` preserve their supported shapes/operation inventory explicitly. `contract.ts` uses the new generated contract for authentication and the archived prototype types for those product operations. Their tests verify prototype coverage, not full current-backend coverage. Migrating the entire product API is separate work; no compatibility with new backend product responses is claimed here.

The original `TL-108-TEST-REPORT.md` is a historical audit snapshot. See `TL-108-REVIEW-FIXES.md` for the subsequent authentication review fixes and current verification.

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

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Typecheck, then build for production |
| `npm run lint` | Run ESLint over the repository |
| `npm test` | Run the Vitest suite (API client, mocks, production build) |
| `npm run typecheck` | Typecheck the app and the tools/tests configs |
| `npm run api:types` | Regenerate `src/apis/schema.d.ts` from `openapi.yaml` |

## Design system

Tailwind CSS v4 with every design decision expressed as tokens in `src/styles/tokens.css`, taken from the Taskline design file: navy and gold brand colours, surfaces, ink text colours, feedback and workflow colours with soft tints, the Inter type scale (display/title/h2/body/sm/cap), radii (controls 8px, menus 10px, cards 12px, dialogs 16px, pills fully round) and three navy-tinted shadows. Statuses map to `todo` / `in-progress` / `in-review` / `done`; priorities have one colour per API value, `lowest` to `highest`. Components use token-backed utilities only â€” no hard-coded colours, font families or radii outside `tokens.css`. Light theme only for now; the design file holds the dark values.

Reusable components live in `src/components/ui`: Button, IconButton, Input, Textarea, Select, Checkbox, Avatar, AvatarGroup, Badge, Modal, Drawer, Dropdown, Tooltip, Toast, Skeleton and EmptyState. Interactive components are built on Radix primitives and sonner.

Accessibility: every control has a visible focus ring and accessible name; Modal and Drawer trap focus and return focus to the element that opened them; toasts and all badge/status colours meet WCAG AA contrast; menu highlight states are clearly visible.

A component showcase is available at `/dev/components` **in development only**. The route and its chunk are excluded from production bundles.

## API contract and client

Auth screens are available at `/login`, `/signup`, `/forgot-password`, and
`/reset-password?token=â€¦`. `/auth-preview` always shows the login design.
They reuse the existing UI components with React Hook Form and Zod. Access tokens
remain in memory; startup calls the refresh endpoint with cookies. Protected URLs
are carried through login in a validated `returnTo` query parameter.

For local auth checks, enable `VITE_USE_MOCKS=true` and restart Vite. Mock login
accepts any valid email and nonempty password. Sign up with `maya@atlasstudio.co`
to check the duplicate-email field error; another email succeeds. Forgot password
returns the same confirmation for all emails. Use
`/reset-password?token=mock-reset-token` for a successful mock reset and any other
token for the expired-link state. The mock session cookie supports page reloads;
it contains no access token and is only a development substitute for the backend's
HttpOnly refresh cookie. Auth shapes now follow backend main; forgot/reset runtime
integration still awaits TL-118. Real API verification of these fixes is pending.

Each auth page owns its own form, schema, and submit handler under `src/pages/auth`.
Only field-error mapping, page focus/title handling, and the visual layout are shared.
New passwords require eight characters (counted as Unicode code points), one number,
and one special character. Login accepts existing passwords without imposing new
password-creation rules.

Run `npm run test:auth` for the auth regression suite, or `npm test` for the full
suite. Auth checks cover rendered forms and keyboard behavior, Zod validation,
field and network errors, safe return URLs, protected routing, mock API payloads,
memory-only tokens, refresh/sign-out races, reset-token reuse, accessibility
semantics, and theme contrast ratios. DOM accessibility checks use axe with its
color-contrast rule disabled because jsdom cannot measure rendered contrast;
token contrast is checked separately. Chrome viewport checks additionally covered
all four forms at 320Ã—568, login at 375Ã—812 and 768Ã—600, and the shared layout at
1440Ã—900. Validation errors can require internal scrolling on short screens.

Mock-only limits: login accepts any syntactically valid credentials; invalid-login
and rate-limit responses are injected by tests. The access token is a fixed string,
not a signed JWT. Reset-token reuse is tracked only during the current mock runtime.
These checks do not verify real email delivery, JWT signatures, refresh-cookie
security flags, cross-device session revocation, or real backend authorization.

`openapi.yaml` is the unchanged backend main contract described above. The archived TL-105 prototype schema is kept separately for product mocks that have not yet migrated.

`api:types` generates `src/apis/schema.d.ts` using openapi-typescript. The shared client constrains authentication calls to the regenerated types and product prototype calls to their explicitly archived types through `contract.ts`. `src/apis/client.typecheck.ts` contains positive and negative compile-time checks. `src/types/apiTypes.ts` exposes the prototype project screen's aliases.

Successful responses retain `{ data }`; lists retain `{ data, meta }`. List queries accept typed `page`, `perPage` and resource-specific filters. `src/services/projectsApi.ts` unwraps the envelopes and collects pages for the current screen. API failures become `ApiError` with `status`, `code`, `message` and optional `fields` from `{ error: { code, message, fields } }`. The project form displays server field errors.

The access token stays in memory. Set it with `api.setAccessToken(session.data.accessToken)` after login. Cookies are included for refresh. `/api/v1/me` refreshes on a 401; only login, refresh and logout skip automatic refresh. Concurrent 401s share one refresh. A request remembers its session version, so a late 401 uses an already-updated token without another refresh. Each request retries at most once. Refresh 401/403 or a retried 401 signs out once per session. Network errors, 5xx responses and malformed refresh responses propagate without discarding the token. No automatic offline loop runs; a later explicit request can retry. An in-flight refresh cannot restore a signed-out session. Sign-out emits `auth:signout` and clears the project screen.

## In-memory mocks and tests

`src/apis/mocks/resources` contains explicit MSW handlers grouped by resource. They share the db in `src/apis/mocks/db.ts` and validation/envelope helpers. The application does not load the contract at runtime. Coverage checks the supported prototype inventory for missing, duplicate or extra handlers, and separately verifies supported auth paths/methods against backend main. It does not claim to implement every new backend operation. A final API-only fallback returns a typed 500 for unimplemented calls.

Atlas Studio has three members, one Website redesign project, four columns, twelve tasks, a comment, a USD budget and expenses. Writes persist in memory and reset on reload. Test setup imports `resetDb` directly from the db module. Done columns have `isDone`; project task counts and progress are derived from tasks and these columns on every read. Moving or deleting tasks updates the next project response. A populated column cannot be deleted (409).

The tests exercise actual validation, permissions/session expiry, missing resources, conflicts, pagination, task moves, comments and financial writes. There is no `X-Mock-Error` shortcut. Client tests use controlled responses to cover network failures and refresh races. The production test invokes a real Vite build with `VITE_USE_MOCKS=true` and checks that neither the worker nor mock code ships. Tests/tooling have a separate Node-enabled `tsconfig.tools.json`; the app config only includes browser types.

## TypeScript compatibility and coordination

openapi-typescript 7.13.0 declares a TypeScript 5.x peer dependency and uses the JavaScript compiler API (`ts.factory`), so the repository uses TypeScript 5.9.3. Habib's agreement on this shared compiler choice is still required; it is not implied by passing tests.

The agreed merge order is #3 (design system), then #2 (Ali), then #4 (Habib); each later branch rebases on main after the previous one merges. Confirm the order and the compiler choice at standup. Do not merge the competing PRs into this branch or claim agreement before the others respond.

The product UI now uses `src/layout/AppLayout.tsx` for the sidebar, top bar,
breadcrumbs, search, notifications and mobile menu. Project pages share
`src/layout/ProjectLayout.tsx`. Pages are under `src/pages`; routes are declared
in `App.tsx`. `/` opens the workspace dashboard.

Implemented design routes include `/w/:workspaceId` (dashboard), `/projects`,
`/my-tasks`, `/members`, and `/settings` under that workspace; `/profile`;
`/projects/:projectId/board`, `/list`, `/calendar`, `/expenses`, and
`/tasks/:reference`; `/onboarding`; and the invitation states at `/invite/:token`.
For the invitation prototype, use `mock-invite-token`, `expired`, `used`, or `wrong`.

With `VITE_USE_MOCKS=true`, the UI loads the original design's Atlas Studio data
from a development-only fixture. Project creation/editing/archiving, task moves,
task properties, checklists, attachment metadata, comments, expense decisions,
member roles, invitations and workspace/profile settings update shared in-memory
state. These product workflows reset on reload and are frontend prototypes;
they do not replace the server's persistence, authorization, file upload or email
endpoints. Authentication continues to use the existing mock API/session flow.
Without mocks, workspace/project/member reads use the existing API contract;
the richer product mutations still need backend integration. No prototype write
is sent to a real backend.

Run `npm run test:workspace` for product routes, shared state, interaction,
permission-display and accessibility checks. `npm test` runs those alongside the
auth and API regression suites. Browser pixel comparison and responsive checks
must be completed separately from the jsdom tests.

## TL-119 board drag and drop

Open `/projects/website-redesign/board` with `VITE_USE_MOCKS=true`. Drag the grip on a card or column using a mouse; on touch, hold the grip briefly before moving. Keyboard: focus a grip, press Space, use Up/Down for card order and Left/Right to change columns (or reorder columns), then Space to drop or Escape to cancel. Normal page scrolling remains available outside the touch grips. Viewers have no drag handles.

The UI updates optimistically on drop, saves through the typed API client/MSW, and restores the previous order with a toast on failure. Ordering saves are serialized. Original elements stay in place while the overlay moves, and auto-scroll is restricted to the board. Mock ordering survives a board remount/refetch; the existing MSW seed resets on a full browser reload.

**Contract alignment pending TL-121:** this branch follows the TL-119 ticket with an explicitly approved provisional contract: `POST /api/v1/tasks/{taskId}/move` takes `{ columnId, beforeId, afterId }`; `PATCH /api/v1/projects/{projectId}/columns/order` takes `{ columnIds }` containing every project column exactly once. `beforeId` names the following task (insert before it); `afterId` names the preceding task (insert after it). Null represents a column boundary; an unanchored move appends. Mocks reject foreign/self/stale neighbors and invalid column sets before mutating state.

Backend `main` currently documents `PATCH /tasks/{taskId}/move` with `{ columnId, position }` and has no column-order operation. The ticket-shaped schemas and MSW handlers here are provisional, not a claim that backend main already supports them. Confirm the agreed contract, regenerate types and adapt the isolated board API boundary before real API verification after TL-121. No backend changes are included.

`npm run test:board` runs the board API, component, ordering and actual dnd-kit sensor tests. Browser/device checks remain necessary for painted drag appearance and physical touch behavior; DOM geometry tests do not replace those checks.


## Main integration on the auth branch

The merged TL-112/TL-119 board and TL-141 expenses page use its existing typed API/MSW transport and dnd-kit implementation inside the auth branch's shared AppLayout/ProjectLayout. Its standalone shell is retained for isolated previews and component tests, so the normal app does not render duplicate sidebars or headers. The project header's prototype task creator and filters are hidden on the API-backed board; board creation uses its API-backed per-column inputs. Query parameters remain on links between project views.

Backend authentication remains generated from the unchanged backend OpenAPI document. Product mocks use `prototype-schema.d.ts`, now incorporating main's explicitly provisional column-order, neighbor-move, expense and multipart receipt types, with operation coverage tracked separately. Other workspace/design prototype screens have not been migrated to the backend product contract. Real API checks and that broader product-data migration remain separate work.


## TL-141 expenses

Open `/projects/website-redesign/expenses` with `VITE_USE_MOCKS=true`. The Expenses tab reuses the merged project shell and existing core components. List and Calendar remain unavailable until their pages merge; no code was imported from unmerged branches.

Amounts and budget totals in the provisional mock contract are integer cents. The form displays the project budget currency and supports two decimal places. Remaining is budget minus approved and pending spending; rejected expenses are excluded. With no budget/currency configured, logging is disabled rather than assuming a currency. URL filters are `status`, `category`, `from`, `to` (inclusive) and `loggedBy`; unrelated query parameters are preserved. Categories are Software, Hardware, Travel, Contractors, Marketing and Other. Expense fields use `amountCents`, `spentOn` and `note`; statuses are `PENDING`, `APPROVED` and `REJECTED`.

The existing MSW seed provides pending, approved, rejected, owned and other-member expenses. Only the logged-in member's pending expenses can be edited/deleted; the mocks enforce this independently of visible controls. Viewers and archived projects are read-only. Mock session identity comes from `session.userId`, returned by the existing mock profile endpoint.

Optional JPEG/PNG/WebP/PDF receipts are limited to 10 MB and checked for extension, MIME type, size and file signatures before saving. The expense is created or updated first, then the file is uploaded as multipart FormData to `POST /expenses/{id}/receipt`. Expense responses contain receipt metadata only. Visible rows download receipts through the authenticated API client at `GET /expenses/{id}/receipt`, create blob URLs for thumbnails/downloads, and revoke those URLs on cleanup. A failed upload can be retried without creating a duplicate expense. MSW stores file bytes separately from expense records. Real backend integration remains unverified.

The phone layout caps the filter/summary header, offers collapsible filters, and keeps the list in a separate scrolling container. Automated DOM tests check the containment classes; physical device/browser scrolling and visual checks remain separate.

Use `npm run test:expenses` for expense validation, receipt, API/MSW and page tests, or `npm test` for the full suite. Requires Node >=22.22.2. No backend or database was added.

The protected Expenses route embeds the API-backed page in the shared project shell, keeping the list and filter/summary areas bounded on phones. Shared Viewer/archived state removes expense write controls; the mock API independently checks its session role, ownership and pending status. Other design projects are resolved through the existing lazy project fixture adapter before their budgets/expenses are requested. The former local-only expense approval demo has been replaced on this route by the merged pending/approved/rejected API-backed screen.
