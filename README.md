# Aforium Projects

React, TypeScript and Vite workspace frontend for the Aforium project management app.

## Run locally

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local`. Set `VITE_USE_MOCKS=true` for development without a backend. Mocking requires both `import.meta.env.DEV` and this flag. The worker starts before React. Production builds never start MSW, exclude the mock code, and remove `mockServiceWorker.js` from the output, even with the flag set to true.

For backend requests, leave mocks disabled and set `VITE_API_BASE_URL` to the backend origin. Contract paths already include `/api/v1`.

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Typecheck, then build for production |
| `npm run lint` | Run ESLint over the repository |
| `npm test` | Run the Vitest suite (API client, mocks, production build) |
| `npm run typecheck` | Typecheck the app and the tools/tests configs |
| `npm run api:types` | Regenerate `src/apis/schema.d.ts` from `openapi.yaml` |

## Design system (TL-106)

Tailwind CSS v4 with all design decisions expressed as tokens in `src/styles/tokens.css` (`@theme`): brand, neutral and semantic colours with subtle surface variants, task **status** tokens (`todo`, `in-progress`, `in-review`, `done`), task **priority** tokens (`low`, `medium`, `high`, `urgent`), the type scale (Inter for body, Space Grotesk for headings) and control/card radii. Components use token-backed utilities only — no raw Tailwind palette classes.

Reusable components live in `src/components/ui`: Button, IconButton, Input, Textarea, Select, Checkbox, Avatar, AvatarGroup, Badge, Modal, Drawer, Dropdown, Tooltip, Toast, Skeleton and EmptyState. Interactive components are built on Radix primitives and sonner.

Accessibility: every control has a visible focus ring and accessible name; Modal and Drawer trap focus and return focus to the element that opened them; toasts and all badge/status colours meet WCAG AA contrast; menu highlight states are clearly visible.

A component showcase is available at `/dev/components` **in development only**. The route and its chunk are excluded from production bundles.

## API contract and client

`openapi.yaml` is a provisional OpenAPI 3.1 draft (JSON is valid YAML). TL-102 has not merged into this repository. The draft covers authentication, workspaces, members, projects, columns, tasks, task moves, task comments, budgets and expenses. Replace it with Karine's TL-102 file **unchanged** when that merges. Raise disagreements in her PR, then adapt client calls, mocks and tests to the agreed contract rather than editing only a local copy.

`api:types` generates `src/apis/schema.d.ts` using openapi-typescript. The shared client in `src/apis/client.ts` constrains paths, methods, path parameters, request bodies, query filters and response envelopes to those types. `src/apis/client.typecheck.ts` contains positive and negative compile-time checks. `src/types/apiTypes.ts` exposes the project screen's aliases; there is no duplicate handwritten model file.

Successful responses retain `{ data }`; lists retain `{ data, meta }`. List queries accept typed `page`, `perPage` and resource-specific filters. `src/services/projectsApi.ts` unwraps the envelopes and collects pages for the current screen. API failures become `ApiError` with `status`, `code`, `message` and optional `fields` from `{ error: { code, message, fields } }`. The project form displays server field errors.

The access token stays in memory. Set it with `api.setAccessToken(session.data.accessToken)` after login. Cookies are included for refresh. `/auth/me` refreshes on a 401; only login, refresh and logout skip automatic refresh. Concurrent 401s share one refresh. A request remembers its session version, so a late 401 uses an already-updated token without another refresh. Each request retries at most once. Refresh 401/403 or a retried 401 signs out once per session. Network errors, 5xx responses and malformed refresh responses propagate without discarding the token. No automatic offline loop runs; a later explicit request can retry. An in-flight refresh cannot restore a signed-out session. Sign-out emits `auth:signout` and clears the project screen.

## In-memory mocks and tests

`src/apis/mocks/resources` contains explicit MSW handlers grouped by resource. They share the db in `src/apis/mocks/db.ts` and validation/envelope helpers. The application does not load the contract at runtime. Adding a contract operation requires adding a real handler; the Vitest coverage test compares all contract methods and paths against registered handlers and fails for missing, duplicate or extra operations. A final API-only fallback returns a typed 500 for unimplemented calls.

Atlas Studio has three members, one Website redesign project, four columns, twelve tasks, a comment, a USD budget and expenses. Writes persist in memory and reset on reload. Test setup imports `resetDb` directly from the db module. Done columns have `isDone`; project task counts and progress are derived from tasks and these columns on every read. Moving or deleting tasks updates the next project response. A populated column cannot be deleted (409).

The tests exercise actual validation, permissions/session expiry, missing resources, conflicts, pagination, task moves, comments and financial writes. There is no `X-Mock-Error` shortcut. Client tests use controlled responses to cover network failures and refresh races. The production test invokes a real Vite build with `VITE_USE_MOCKS=true` and checks that neither the worker nor mock code ships. Tests/tooling have a separate Node-enabled `tsconfig.tools.json`; the app config only includes browser types.

## TypeScript compatibility and coordination

openapi-typescript 7.13.0 declares a TypeScript 5.x peer dependency and uses the JavaScript compiler API (`ts.factory`), so the repository uses TypeScript 5.9.3. Habib's agreement on this shared compiler choice is still required; it is not implied by passing tests.

The agreed merge order is #3 (design system), then #2 (Ali), then #4 (Habib); each later branch rebases on main after the previous one merges. Confirm the order and the compiler choice at standup. Do not merge the competing PRs into this branch or claim agreement before the others respond.

The active workspace is currently `atlas-studio` in `src/apis/index.ts`. Replace that constant when workspace selection is implemented. The app currently has a project screen at `/`; other resources are ready for later screens.
