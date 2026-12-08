import { readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'

const root = process.cwd()
const latest = JSON.parse(readFileSync('test-results/tl108-final.json', 'utf8'))
const session = JSON.parse(readFileSync('test-results/tl108-session-final.json', 'utf8'))
const pages = JSON.parse(readFileSync('test-results/tl108-pages-final.json', 'utf8'))
const files = [...latest.testResults.filter(file => !file.name.endsWith('auth-session.test.ts') && !file.name.endsWith('auth-pages.test.tsx')), ...session.testResults, ...pages.testResults]
const escape = value => String(value).replaceAll('|', '\\|').replaceAll('\n', ' ').replace(/\u001b\[[0-9;]*m/g, '').slice(0, 500)
const rows = []
const add = (id, feature, description, preconditions, steps, expected, actual, status, evidence, source, severity = '—') => rows.push({ id, feature, description, preconditions, steps, expected, actual, status, evidence, source, severity })
let auto = 0
for (const file of files) {
  const path = relative(root, file.name).replaceAll('\\', '/')
  const source = readFileSync(path, 'utf8')
  for (const test of file.assertionResults) {
    const excluded = test.status === 'pending' || test.status === 'skipped'
    const status = excluded ? 'EXCLUDED' : test.status === 'passed' ? 'PASS' : 'FAIL'
    const title = test.title.length > 260 ? test.title.slice(0, 220) + ' [long boundary fixture; see source]' : test.title
    const rawTitle = test.title.split(':')[0]
    const line = Math.max(1, source.split('\n').findIndex(text => text.includes(rawTitle)) + 1)
    const artifact = path.endsWith('auth-session.test.ts') ? 'test-results/tl108-session-final.json' : path.endsWith('auth-pages.test.tsx') ? 'test-results/tl108-pages-final.json' : 'test-results/tl108-final.json'
    const production = path.includes('client.test') ? 'src/apis/client.ts' : path.includes('auth-session') ? 'src/services/authSession.ts; src/apis/mocks/resources/auth.ts' : path.includes('auth-pages') ? 'src/pages/auth/; src/services/authErrors.ts' : path.includes('auth-routing') || path.includes('routing-audit') ? 'src/App.tsx; src/layout/AppLayout.tsx; src/pages/auth/InvitePage.tsx; src/services/authErrors.ts' : path.includes('checklist') || path.endsWith('/auth.test.ts') ? 'src/services/authSchema.ts; src/apis/mocks/resources/auth.ts' : path.includes('workspace') ? 'src/services/workspaceStore.ts; src/services/workspaceSchema.ts; src/pages/; src/layout/' : path.includes('production') ? 'vite.config.ts; src/main.tsx' : 'src/apis/mocks/resources/; src/apis/mocks/helpers.ts'
    const bug = test.title.match(/BUG-00\d/)?.[0]
    add(`AUTO-${String(++auto).padStart(3, '0')}`, test.ancestorTitles.join(' / '), title,
      'Existing test fixture; isolated mocked service/session or seeded workspace as defined in test file.',
      `Execute the named test in ${path}; the test definition contains exact input, interactions and assertions.`,
      excluded ? 'Do not execute excluded design/responsive/accessibility audit.' : title,
      excluded ? 'Not executed in this audit; excluded by command filter.' : status === 'PASS' ? 'All assertions satisfied.' : escape(test.failureMessages?.[0]?.split('\n').slice(0, 2).join(' ') ?? 'Assertion failed.'),
      status, `[execution](${artifact}) — ${test.fullName.length > 400 ? title : test.fullName}`,
      `[test](${path}:${line}); ${production}`, bug === 'BUG-001' || bug === 'BUG-004' ? 'High' : bug ? 'Medium' : '—')
  }
}
// The contrast file was deliberately excluded before collection; preserve every case as excluded.
for (let index = 1; index <= 12; index++) add(`EXC-${String(index).padStart(2, '0')}`, 'Design exclusions', `Prior contrast test ${index} in auth-contrast.test.ts`, 'Earlier suite contains 12 contrast cases; not imported in this audit.', 'None; explicitly excluded.', 'No visual/contrast evaluation.', 'NOT TESTED — explicitly excluded by developer request.', 'EXCLUDED', 'CLI --exclude tests/auth-contrast.test.ts; prior 281-case run recorded in conversation.', 'tests/auth-contrast.test.ts')

const manuals = [
  ['Repository/config inspection', 'Read package.json, tsconfig.json, tsconfig.tools.json, vite.config.ts and vitest.config.ts.', 'Existing React 19 + TS + Vite, RHF/Zod, Vitest/RTL/MSW; no install required.', 'package.json; tsconfig.json; vitest.config.ts'],
  ['Authentication contract', 'Read generated Session/Member and openapi auth operations, compare services and mock envelopes.', 'Login/refresh/logout/me are generated; register/forgot/reset remain provisional, isolated calls.', 'src/apis/schema.d.ts:331; src/apis/schema.d.ts:419; src/services/authSession.ts:53'],
  ['Memory-only storage source audit', 'Trace token writes and scan src for localStorage, sessionStorage, indexedDB, caches and persistence middleware.', 'Token is a closure variable in client.ts; no application token/password persistence calls found. Runtime browser storage not verified.', 'src/apis/client.ts:25; src/apis/client.ts:73'],
  ['Mock refresh cookie', 'Read login/refresh/logout Set-Cookie handlers and browser worker startup.', 'Cookie is a readable mock active-session flag, Path=/, SameSite=Lax; no HttpOnly/Secure and no actual refresh-token rotation. Access token is not that cookie.', 'src/apis/mocks/resources/auth.ts:8; src/apis/mocks/resources/auth.ts:19'],
  ['Mock account capabilities', 'Read seed and credentials handler; compare real authentication identity to design fixture identity.', 'No credential-backed account directory: valid email + nonempty password returns seed member ali. Design fixture mh is separate. Disabled accounts and true account switching unsupported.', 'src/apis/mocks/data.ts:4; src/apis/mocks/resources/auth.ts:12; src/apis/mocks/designData.ts:7'],
  ['JWT capabilities', 'Inspect token issuance, consumers and repository JWT parsing references.', 'Opaque fixed test token. No JWT parser, exp/iat/sub/role/permission claim checks or signature verification implemented. Contract Session only promises a string.', 'src/apis/mocks/resources/auth.ts:7; src/apis/schema.d.ts:419'],
  ['Password policy', 'Read password rules and each resolver/submit binding.', 'New passwords require six Unicode code points, ASCII digit and special character; whitespace does not count as special. Login only requires nonempty password. No maximum password/email policy defined.', 'src/services/authSchema.ts:3; src/pages/auth/LoginPage.tsx:23; src/pages/auth/ResetPasswordPage.tsx:27'],
  ['Unsafe rendering and exposure source audit', 'Search src for dangerous HTML/eval/storage/logging; trace body/headers/URLs in auth calls; inspect .env.example.', 'Auth errors rendered as React text; credentials in POST bodies, tokens in authorization headers, no token logging in auth source. Only startup console.error found. Example env has no secret. This is bounded source review, not proof of all runtime exposure.', 'src/services/authSession.ts:55; src/apis/client.ts:89; src/main.tsx:20; .env.example'],
  ['Shell/route source inspection', 'Read App.tsx routes and AppLayout/ProjectLayout navigation and Outlet use; do not inspect appearance.', 'All required route declarations, sidebar/top-bar/content component structure exist. Workspace route identifier is not validated (BUG-001).', 'src/App.tsx; src/layout/AppLayout.tsx:32; src/layout/ProjectLayout.tsx'],
  ['Request lifetime review', 'Read fetch/request methods and async version checks.', 'Concurrent refresh and late-session guards exist; no built-in deadline/timeout for never-settling auth transport. Rejected TimeoutError tested; automatic timeout not established.', 'src/services/authSession.ts:32; src/services/authSession.ts:55; src/apis/client.ts:53'],
]
manuals.forEach(([feature, steps, actual, source], i) => add(`MAN-${String(i + 1).padStart(2, '0')}`, feature, 'Non-automated source inspection', 'Read current working tree; no production edits.', steps, 'Determine supported behavior and limits without claiming runtime verification.', actual, 'PASS', 'Source reviewed during this audit; relevant lines cited.', source))
for (const [id, feature, actual, evidence] of [
  ['CMD-01', 'TypeScript', 'App and tools TypeScript checks exit 0.', 'Terminal session 81784'],
  ['CMD-02', 'ESLint', 'eslint . exits 0.', 'Terminal session 81784'],
  ['CMD-03', 'Production build', 'Direct Vite build exits 0; large bundle and ineffective dynamic import warnings retained.', 'test-results/tl108-build-direct.log'],
  ['CMD-04', 'Development server', 'Existing mock preview responds HTTP 200 at /login; HTML response alone does not verify app runtime.', 'Invoke-WebRequest http://127.0.0.1:5174/login'],
]) add(id, feature, 'Tooling/runtime availability', 'Installed dependencies and existing mock server.', 'Run exact command in command section.', 'Successful completion.', actual, 'PASS', evidence, feature === 'TypeScript' ? 'tsconfig.json; tsconfig.tools.json' : feature === 'ESLint' ? 'eslint.config.js' : 'vite.config.ts; src/main.tsx')
add('CMD-05', 'npm build wrapper', 'Normal package-script invocation', 'Sandboxed environment and installed nvm npm.', 'Invoke npm-cli.js run build with runtime PATH.', 'npm script executes typecheck and Vite.', 'Nested Node v21.6.0 fails EPERM lstat user directory; direct compiler/linter/Vite equivalents passed.', 'BLOCKED', 'test-results/tl108-build.log', 'package.json')

const e2e = ['Successful login', 'Failed login', 'Successful registration', 'Duplicate email registration', 'Forgot password: registered email', 'Forgot password: unregistered email', 'Valid mock reset', 'Invalid mock reset', 'Protected route while logged out', 'Return to destination after login', 'Reload session restore', 'Reload session restore failure', 'Logout', 'Protected route after logout', 'Switch accounts (limited by mock)', 'Workspace navigation', 'Project navigation', 'Task panel routing', 'Invitation routing']
e2e.forEach((feature, i) => add(`E2E-${String(i + 1).padStart(2, '0')}`, feature, 'Actual-browser functional flow', 'Local mock preview; dedicated browser tab; disposable test data.', 'Open preview; execute named flow with current mock fixtures; verify URL/session/result without assessing appearance.', 'Matches corresponding automated functional assertions and documented mock limits.', 'Fresh local Chrome tab failed: The browser access host is unavailable. No UI action executed; user data untouched.', 'BLOCKED', 'cua.createBrowserTab chrome http://127.0.0.1:5174/login — returned host unavailable', 'src/App.tsx; src/services/authSession.ts; src/pages/auth/'))
const routes = ['/profile', '/w/atlas-studio', '/w/atlas-studio/projects', '/w/atlas-studio/my-tasks', '/w/atlas-studio/members', '/w/atlas-studio/settings', '/projects/website-redesign/board', '/projects/website-redesign/list', '/projects/website-redesign/calendar', '/projects/website-redesign/expenses', '/projects/website-redesign/tasks/WEB-18']
routes.forEach((path, i) => add(`LIFE-${String(i + 1).padStart(2, '0')}`, 'Browser route lifecycle', path, 'Browser control plus authenticated/signed-out mock sessions.', 'For this route: direct URL, normal reload, hard reload, new tab, close/reopen, Back/Forward, logout then revisit; verify exact destination and isolation.', 'Guard applies on every entry; intended destination preserved; valid reload uses refresh; terminated session stays signed out.', 'Actual browser unavailable. MemoryRouter tests verify initial guard/render/return-to only, not reload/tab/bfcache semantics.', 'BLOCKED', 'Browser host unavailable; see E2E blocker.', 'src/App.tsx; src/services/authSession.ts'))
add('E2E-20', 'Browser storage and console', 'Inspect local/session storage, IndexedDB, cookies, caches, URL and console before login, after login/refresh/logout.', 'Dedicated local browser tab.', 'Perform authentication lifecycle and inspect runtime storage/console/network.', 'No persisted access token or password; no sensitive logs; cookie is only mock refresh flag.', 'Browser host unavailable; source audit and storage spies are not a replacement.', 'BLOCKED', 'Browser host unavailable.', 'src/apis/client.ts; src/apis/mocks/resources/auth.ts')

const unsupported = ['JWT decoding/signature and malformed/modified JWT payload', 'JWT exp/iat/sub and role/permission claims', 'Disabled or inactive accounts', 'Authenticate each mock member as a distinct account', 'Register a durable new account and reject arbitrary repeated registration', 'Reset actually updates password; new password accepted and old password rejected', 'Time-based reset expiry and account-bound reset token', 'Reset consumed-token persistence across mock restart', 'Refresh credential expiry/rotation/corruption with real credential semantics', 'Invitation API errors/unexpected invitation HTTP responses', 'Multiple actual workspaces and workspace switching', 'Backend authorization from local Viewer display restrictions']
unsupported.forEach((feature, i) => add(`NA-${String(i + 1).padStart(2, '0')}`, 'Unsupported mock scenario', feature, 'Current unchanged mock.', 'Inspect supported model and corresponding characterization tests.', 'Do not invent capabilities or claim production security.', 'Current mock does not implement this behavior; isolated error fixtures only test frontend handling where possible.', 'NOT APPLICABLE', 'Mock source inspection; tests/tl108-checklist.test.ts', 'src/apis/mocks/resources/auth.ts; src/apis/mocks/data.ts; src/pages/auth/InvitePage.tsx'))
const backend107 = ['Real login', 'Real sign-up', 'Real session restoration', 'JWT issuance', 'JWT signature verification', 'Real refresh', 'Refresh-token rotation if required', 'Real authentication errors', 'Refresh-cookie security', 'Server authentication', 'Server authorization', 'Actual session invalidation']
const backend118 = ['Real forgot endpoint', 'Real reset endpoint', 'Email delivery', 'Reset token generation', 'Reset token expiration', 'Reset token single-use', 'Actual password updates', 'Real account enumeration protection']
for (const [task, list] of [['TL-107', backend107], ['TL-118', backend118]]) list.forEach((feature, i) => add(`${task}-${String(i + 1).padStart(2, '0')}`, 'Pending backend integration', feature, 'Corresponding real backend task merged and test environment available.', 'Execute real endpoint/credential lifecycle after backend integration.', 'Verify agreed backend contract and security controls.', 'No real backend connected; mock results cannot verify this.', 'BLOCKED', 'User environment declaration; provisional auth operations.', 'src/services/authSession.ts; openapi.yaml'))
add('NR-01', 'Long-running reliability', 'Heap/memory-leak profiling and never-settling transport recovery', 'Browser profiling environment and explicit timeout policy.', 'Profile repeated auth/navigation and hang transport beyond agreed deadline.', 'No leaked listeners or permanently busy state under agreed timeout policy.', 'Not executed. No explicit client timeout policy exists; source review identified unbounded pending fetch risk.', 'NOT RUN', 'Source review only; no heap/runtime evidence.', 'src/services/authSession.ts; src/apis/client.ts')
add('EXC-SIDEBAR', 'Responsive sidebar acceptance criterion', 'Sidebar collapses below 768 px', 'Explicit user exclusion.', 'None.', 'Do not evaluate.', 'NOT TESTED — explicitly excluded by developer request.', 'EXCLUDED', 'User-provided TL-108 testing checklist section 2.', 'src/layout/AppLayout.tsx')

const counts = Object.fromEntries(['PASS', 'FAIL', 'BLOCKED', 'NOT APPLICABLE', 'NOT RUN', 'EXCLUDED'].map(status => [status, rows.filter(row => row.status === status).length]))
const automated = rows.filter(row => row.id.startsWith('AUTO-') && ['PASS', 'FAIL'].includes(row.status))
const prefix = `# TL-108 — Functional and Technical Test Report

Date: 2026-12-04 (Asia/Beirut). Scope: current uncommitted working tree on feature/TL-108-shell-and-auth. No production source or mock behavior changed during this audit. Only tests and report/evidence files changed. Existing development data was not mutated by tests; MSW fixtures are isolated in test processes. No visual, CSS, Tailwind, responsive, viewport or screenshot evaluation was performed.

## Executive summary

Automated functional tests: **${automated.length} executed; ${automated.filter(row => row.status === 'PASS').length} PASS; ${automated.filter(row => row.status === 'FAIL').length} FAIL**. Earlier applicable cases were retained and reverified; missing cases were added. Failures are deliberately retained. No claim that mock success proves real integration.

The complete registry below contains ${rows.length} cases (each parameterized Vitest assertion is one case; loops within a test are not counted again). Manual inspection, tooling, blocked lifecycle/backend cases and exclusions are separately identified. These totals are an audit inventory, not unique requirement coverage.

| Status | Cases |
|---|---:|
${Object.entries(counts).map(([status, count]) => `| ${status} | ${count} |`).join('\n')}
| Total | ${rows.length} |

Executed-case pass percentage: **${(100 * counts.PASS / (counts.PASS + counts.FAIL)).toFixed(2)}%** = ${counts.PASS}/(${counts.PASS}+${counts.FAIL}). Automated-only pass percentage: ${(100 * automated.filter(row => row.status === 'PASS').length / automated.length).toFixed(2)}%. Excluded, blocked, N/A and not-run cases are absent from both denominators. The registry counts 12 previously existing contrast cases excluded before test collection, plus 12 filtered sidebar/DOM accessibility audit cases and the explicit sidebar acceptance item. No prior visual pass is reused as a pass in this report.

**Readiness: not ready for an unconditional approval.** Four functional defects reproduced; actual-browser end-to-end/lifecycle/storage-console checks blocked. Functional source review was completed manually; manual browser interaction was not possible. No fixes applied. Await explicit user approval before production changes.

## Evidence and execution provenance

- Baseline: [tl108-baseline.json](test-results/tl108-baseline.json): 257 pass, 0 fail, 12 filtered; contrast file excluded before collection.
- Main final run: [tl108-final.json](test-results/tl108-final.json): 356 pass, 3 fail, 12 filtered. This includes all new cases except the strengthened logout assertion.
- Latest session suite: [tl108-session-final.json](test-results/tl108-session-final.json): replaces the entire auth-session file results in final totals; includes BUG-004. No duplicate counting of old session cases.
- Latest page suite: [tl108-pages-final.json](test-results/tl108-pages-final.json): replaces the auth-pages file results, adding six delayed/timeout/retry/duplicate-submission cases for signup/forgot/reset. Prior page cases are counted once.
- Page test fixture adjustment: jsdom DOMException does not satisfy instanceof Error, so the implemented safe general error is expected rather than exact transport text. The lifecycle/retry assertions remain unchanged; no production fix or error suppression was made.
- Initial supplemental run: [tl108-additional.json](test-results/tl108-additional.json). Two test-authoring assumptions were corrected: schemas do not define a maximum email length; a test probe output also has an implicit status role. Neither is counted as a product defect. Three actual defects remained; no production behavior or expected requirements weakened.
- [Direct build log](test-results/tl108-build-direct.log), [npm wrapper environment failure](test-results/tl108-build.log). PowerShell renders Vite stderr warnings as NativeCommandError text even though the direct build exit code is 0.
- Exact executable test definitions link from every automated case. JSON logs contain assertion failures and fixture names; no real credentials/tokens were used.
- Browser attempt: cua.createBrowserTab('chrome', 'http://127.0.0.1:5174/login', {sessionName:'🧪 TL-108 functional QA'}) returned **The browser access host is unavailable**. Earlier automatic approval also rejected binding an unrelated Chrome window. User approved a fresh tab; no further access to unrelated content was attempted.

## Initial inspection and test infrastructure

Inspected package/configuration, route tree, auth pages, RHF/Zod schemas/resolvers, auth errors, session store, API client, MSW auth/seed helpers, workspace store and existing test files before adding tests. React 19, TypeScript 5.9, Vite 8, React Router 7, React Hook Form 7, Zod 4, Vitest 5, RTL, MSW 3 and axe-core are already installed. No package installation or new competing framework introduced. Unit/MSW tests use Node; component/router tests use jsdom. Browser tests require working computer-use browser access, which is unavailable. jsdom is not browser E2E.

The generated Session is an accessToken string plus Member; the generated contract has login/refresh/logout/me. Register/forgot/reset remain provisional operations pending TL-107/TL-118. JWT claims are not invented as extra client requirements.

## Login results

RHF/Zod required fields, email correction/normalization, invalid-submission suppression, Enter/button submission, visibility toggle, error mapping, retry, duplicate click suppression and safe return-to are covered. Isolated rejection fixtures cover all requested HTTP statuses, malformed sessions, network failures and slow completion. Real invalid-credential authentication cannot be proven: current mock accepts any valid email/nonempty password and returns seed member ali. Characterization PASS means the limitation was reproduced, not that those credentials are securely authenticated. Navigating during delayed browser login remains blocked; async logout/login and refresh races are automated.

## Sign-up results

Valid provisional registration, field required/boundary rules, Unicode/special inputs, password complexity, duplicate email including uppercase, field aliases/unknown fields, retry after correction and signed-out failures covered. The configured duplicate is maya@atlasstudio.co; arbitrary newly registered addresses are not retained and repeat registrations succeed. Mock overwrites first member name instead of creating a real account. This is an unsupported mock capability, not a claim of durable account creation. Signup has no confirmation field by current design/schema, so confirmation tests apply only to reset.

## Forgot password results

Registered/unknown addresses receive exactly the same frontend success text and same navigation. Known not-found errors are normalized; invalid inputs do not request; network failures do not claim success. API response equality covered separately. Mock forgot handler always succeeds and performs no email delivery or timing mitigation. Real enumeration resistance and email delivery pending TL-118.

## Reset password results

Valid mock token, absent/empty/whitespace tokens, malformed/modified/unknown tokens, mismatch, field mapping, successful status/link and single-use within one mock lifetime covered. Multiple token parameters deterministically use the first value. Token stays in the route by requirement and is sent in POST body; no storage writes. Reset does not actually update a credential database; token expiry/account binding and persistence across mock restart unsupported. No real password update or old-password rejection claimed. Runtime logs/referrers/cache inspection remains blocked.

## Mock JWT results

This implementation **does not issue a JWT**: the test token is an opaque fixed string with no three-part payload. No JWT decoder, cryptographic verifier, exp/iat/sub/roles/permissions claims exist. Missing/empty/non-string access tokens and invalid user IDs in session responses are rejected. Arbitrary nonempty opaque strings are allowed by current string contract; that is not signature verification. Token rejection and refresh-401/403 behavior are tested through isolated API fixtures. Actual JWT issuance/signature/expiry enforcement pending TL-107.

## Token storage results

Static audit and storage spies verify no localStorage/sessionStorage writes by tested login/signup/restore/reset paths; token is client closure state and logout clears it immediately. Auth request URLs contain no tested password; public endpoints receive no bearer token. No indexedDB/cache/persist middleware calls found in application source. This is not a live-browser inspection of IndexedDB, service-worker caches or cookies. Mock refresh credential is only a readable session-flag cookie; HttpOnly, Secure and production refresh-token security have not been verified.

## Session restoration results

Startup restore deduplication, successful refresh, malformed payloads, transient failures/retry, 401/403 anonymous state, concurrent protected-request refresh, single retry, late old 401, newer-login wins and logout during pending restore covered. Protected content is withheld while loading; no premature redirect under tested initialization. Normal/hard reload/new-tab/close-reopen and browser cookie semantics remain blocked; Node uses db.session.active and is not identical to browser cookie-based restoration. No automatic request timeout is implemented; an injected rejected TimeoutError is covered, but a never-settling fetch may remain pending.

## Logout results

Successful/repeated logout, bearer sent before memory clear, invalidated mock refresh, immediately cleared state on error and late response races tested. **BUG-004:** failed logout leaves the refresh credential valid; subsequent restore resurrects the session. Browser Back/Forward, hard reload and per-route logout lifecycle remain blocked. Workspace store resets on AppLayout unmount; actual cross-account runtime testing is unsupported by the single-identity mock and blocked browser.

## Routing results

All 11 required protected destinations render/guard through existing and supplemental tests; every destination is returned to exactly after two failed logins then success, with query/hash preserved. Unknown projects/tasks handled. Router Back/Forward tested with MemoryRouter. External/protocol-relative/raw-encoded external return-to values and auth-loop routes rejected. This does not prove browser history cache or hosting deep-link rewrites. **BUG-001:** workspaceId is not checked; a nonexistent workspace URL renders the current workspace data.

## Invitation results

Known valid/expired/used/wrong/unknown/malformed fixtures open, login link preserves invitation path and invited email. Wrong-account state is selected by literal token 'wrong', not actual session identity: **BUG-002**. No invitation API calls exist, so injected invitation HTTP failures/account-bound expiry cannot be tested against this implementation. Missing /invite parameter falls through global fallback; no added invitation functionality was introduced.

## App shell functional results

Existing sidebar links, project tabs, task panel links, search and notification interactions, profile preferences and read-only Viewer controls covered in applicable existing tests. Sidebar/top-bar/content components exist by source/semantic checks; appearance untouched. Search/notifications are beyond required slots and no absent full system is reported as a bug. Only one workspace is implemented. Prototype local mutations are not server authorization or persistence.

## Zod validation results

Schemas are actually connected by zodResolver. Required field placement, email trimming, uppercase acceptance, whitespace rejection, Unicode/type/null/undefined boundaries, name max100, new password six code points/digit/special, reset confirmation and unchanged login legacy-password acceptance covered. Email and password have no explicit max beyond name max; no invented requirement is imposed. Malformed server fields trigger BUG-003. Server error types are not runtime-validated before mapping.

## Security findings

No real server-side security conclusion is possible. Frontend route guards are not authorization. Mock permissive login, fixed token, readable cookie, reset stubs and fixture identity are documented mock limits. Unsafe React HTML rendering is not used by auth errors and a markup payload remains text in tested render. Open-redirect rejection and memory-only token paths pass within tested boundaries. Workspace identifier confusion, invitation account mismatch and failed-logout restoration are unresolved. No complete penetration test, dependency vulnerability audit, live browser logging audit or backend signature/cookie/CSRF verification is claimed.

## Code quality findings and build results

TypeScript app/tools and ESLint pass. Direct Vite production build passes; production exclusion test also passes. Warnings: main JS bundle roughly 659 kB minified; dynamic import of apis/index cannot split it because authSession imports it statically. These are performance/maintainability observations, not design bugs. Normal npm build wrapper blocked by nested runtime EPERM; equivalent underlying checks passed. No uncontrolled refresh loop reproduced. Error mapping lacks runtime shape guards (BUG-003); requests have no built-in timeout; listener/heap stress profiling not run. No source changes applied to hide errors.

## Complete bug list

### BUG-001 — Nonexistent workspace routes render current workspace data

- Severity: **High**. Feature: workspace routing/context. Preconditions: authenticated mock session with seeded Atlas Studio data.
- Reproduce: open /w/nonexistent-workspace/members. Expected: reject/redirect the invalid resource with clear unavailable state. Actual: current Atlas Studio members (including Maya) render under nonexistent-workspace URL; navigation points back to stored workspace.
- Source/root cause: [AppLayout.tsx:32](src/layout/AppLayout.tsx:32) builds base solely from global state; [App.tsx](src/App.tsx) accepts any workspaceId; initialization does not use route ID. This is frontend context confusion, not demonstrated access to another server tenant.
- Evidence: failing BUG-001 in tests/tl108-routing-audit.test.tsx and tl108-final.json. Actual member text count 2, expected 0.
- Recommended technical fix: validate/load workspace by route identifier and handle unknown/unauthorized IDs before rendering Outlet. Criteria: required routes and correct workspace context (10/11).

### BUG-002 — Invitation account mismatch is not derived from session

- Severity: **Medium** in current local prototype. Feature: invitation. Preconditions: authenticated Maya fixture; invitation addressed to Sara.
- Reproduce: open /invite/mock-invite-token while authenticated as Maya. Expected: require invited identity, or an authoritative eligibility check; no accept action for mismatched identity. Actual: Accept and join button available; only literal /invite/wrong produces wrong-account state.
- Source/root cause: [InvitePage.tsx:20](src/pages/auth/InvitePage.tsx:20), [InvitePage.tsx:34](src/pages/auth/InvitePage.tsx:34). Account comparison/eligibility is absent. Actual backend membership escalation is not demonstrated; accept changes only local state.
- Evidence: failing BUG-002 in routing audit; unexpected accept button.
- Recommended technical fix: derive identity/eligibility from session or invitation API when available; do not extend invitation scope beyond agreed task. Criteria: invitation route functional behavior (10/12).

### BUG-003 — Unexpected server field shape throws inside error handling

- Severity: **Medium**. Feature: auth form errors. Preconditions: simulated 422 with error.fields.email = null.
- Reproduce: pass that ApiError through applyAuthError with email allowed; equivalent isolated response can reach form error mapping. Expected: safe general error fallback. Actual: TypeError reading index0 of null; handler rejects instead of reporting recoverable error.
- Source/root cause: [authErrors.ts:10](src/services/authErrors.ts:10) accesses messages[0] without verifying array/non-null. TypeScript does not validate network JSON.
- Evidence: failing BUG-003 and stack in tl108-final.json.
- Recommended technical fix: validate error envelope/field arrays at runtime; ignore malformed details and preserve general message. Criteria: correct server error mapping/reliable form behavior (4/12).

### BUG-004 — Failed logout can restore the just-terminated local session

- Severity: **High**. Feature: logout/session lifecycle. Preconditions: logged-in mock session; logout transport fails before server invalidates refresh flag.
- Reproduce: login; fail /auth/logout with network error; logout clears memory; restore normal transport; call restoreSession (equivalent auth initialization). Expected: intentional logout not silently undone, or explicit failure/retry workflow preventing an assumption that server session ended. Actual: restore succeeds and status becomes authenticated.
- Source/root cause: [authSession.ts:83](src/services/authSession.ts:83) clears memory but cannot invalidate refresh credential when request fails; [authSession.ts:32](src/services/authSession.ts:32) later restores unconditionally. Client-side local logout cannot itself guarantee server invalidation.
- Evidence: failing BUG-004 in latest auth-session JSON: received authenticated, expected anonymous. Browser reload reproduction remains blocked; service lifecycle reproduced.
- Recommended technical fix: define explicit failed-logout handling/retry and a safe local sign-out intent policy consistent with memory-only access tokens, plus backend credential invalidation when reachable. Do not claim server logout succeeded on network failure. Criteria: session security and mock auth lifecycle (5/12).

## Acceptance criteria verification

| # | Criterion | Status | Test / expected | Actual / evidence | Source / issue |
|---|---|---|---|---|---|
| 1 | Signed-out redirect | PASS | Every required protected route redirects before content | Guard tests pass; exact destination retained | App.tsx; auth-routing.test.tsx |
| 2 | Return to original page | PASS | All 11 protected destinations after two failures then success, query/hash intact | Supplemental route cases pass | authSchema.ts:41; tl108-routing-audit.test.tsx |
| 3 | Forms use Zod | PASS | Invalid input blocked; valid boundary accepted | Schema and RTL cases pass | authSchema.ts; four auth pages |
| 4 | Server errors at right field | FAIL | Valid envelopes mapped; malformed errors recover safely | Valid field errors pass; null detail throws BUG-003 | authErrors.ts:10 |
| 5 | Session survives page reload | BLOCKED | Actual browser reload uses refresh, without stored access token | Service restore passes; actual normal/hard reload blocked; failed logout issue separate | authSession.ts; E2E-11/LIFE cases |
| 6 | Access token memory only | PASS | Tested flows make no storage writes; source token is closure state | Source + spies pass; live storage/caches audit BLOCKED | client.ts:25; auth-session.test.ts |
| 7 | Sidebar below 768 px | EXCLUDED | No test | NOT TESTED — explicitly excluded by developer request. | AppLayout.tsx |
| 8 | Duplicate email field error | PASS | API conflict maps to email, correction allows retry | Mock + component cases pass including uppercase duplicate | SignupPage.tsx; auth-pages.test.tsx |
| 9 | Forgot message identical | PASS | Registered and unknown success match; normalized unknown errors | Response equality + UI text tests pass | ForgotPasswordPage.tsx; authErrors.ts |
| 10 | Required routes exist | PASS | All declarations resolve under current mock IDs | Route render/guard cases pass; invalid workspace handling FAIL separately BUG-001 | App.tsx |
| 11 | Required shell components exist | PASS | Sidebar/top-bar/content/Outlet present; appearance excluded | Source and semantic assertions pass | AppLayout.tsx; ProjectLayout.tsx |
| 12 | Mock auth flows work | FAIL | Existing supported flows recover safely and respect session lifecycle | Most pass; BUG-003/004; invitation mismatch BUG-002 | authSession.ts; authErrors.ts; InvitePage.tsx |
| 13 | Real API verification | BLOCKED | Verify after TL-107/TL-118 | No backend; no real integration/security claim | Pending cases below |

## Mock implementation limitations

No true credential directory, true JWT, disabled accounts or distinct account login. Signup mutates seed first member name and doesn't persist arbitrary accounts. Forgot sends no email. Reset consumes only one known fixture token, clears session and does not write passwords; no time/account-bound expiry; reset-used state resets with mock database. Browser refresh uses a readable active flag, while Node fixtures use db.session.active. Product fixture/profile uses a different identity from auth seed; local role controls and data are demo state. Invitation state is locally derived, no server call. Product changes reset on reload; real API writes/authz/file handling not implemented by these prototypes. None of these limitations were modified to pass tests.

## Pending TL-107 integration tests

${backend107.map(text => '- ' + text + ' — BLOCKED (backend unavailable).').join('\n')}

## Pending TL-118 integration tests

${backend118.map(text => '- ' + text + ' — BLOCKED (backend unavailable).').join('\n')}

## Excluded UI/UX and responsive testing

All appearance, styling, CSS/Tailwind, colors/contrast, spacing/dimensions, icons/alignment, animations, visual accessibility/regression, viewport/mobile/breakpoints/sidebar-collapse evaluation excluded. Existing sidebar and automated accessibility audit cases were filtered rather than executed. The required sidebar criterion is **NOT TESTED — explicitly excluded by developer request.** No production UI/design modifications in this testing phase.

## Commands to reproduce all tests

Normal machine commands (same underlying existing tools):

\x60\x60\x60powershell
npm run typecheck
npm run lint
npx vitest run --exclude tests/auth-contrast.test.ts --testNamePattern '^(?!.*(?:collapses and expands the desktop sidebar|opens a mobile navigation drawer|automated accessibility checks|workspace accessibility semantics)).*$' --reporter=json --outputFile=test-results/tl108-final.json
npx vitest run tests/auth-session.test.ts --reporter=json --outputFile=test-results/tl108-session-final.json
npx vitest run tests/auth-pages.test.tsx --testNamePattern '^(?!.*automated accessibility checks).*$' --reporter=json --outputFile=test-results/tl108-pages-final.json
npm run build
$env:VITE_USE_MOCKS='true'
npm run dev -- --host 127.0.0.1 --port 5174
\x60\x60\x60

Exact environment execution used absolute bundled Node because PATH Node/npm wrappers cannot reliably run in this sandbox:

\x60\x60\x60powershell
$qaNode = 'C:/Users/LapTop 1/AppData/Local/OpenAI/Codex/runtimes/cua_node/bbc9141fe9f920ac/bin/node.exe'
& $qaNode node_modules/typescript/bin/tsc --noEmit
& $qaNode node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
& $qaNode node_modules/eslint/bin/eslint.js .
& $qaNode node_modules/vitest/vitest.mjs run --exclude tests/auth-contrast.test.ts --testNamePattern '^(?!.*(?:collapses and expands the desktop sidebar|opens a mobile navigation drawer|automated accessibility checks|workspace accessibility semantics)).*$' --reporter=json --outputFile=test-results/tl108-final.json
& $qaNode node_modules/vitest/vitest.mjs run tests/auth-session.test.ts --reporter=json --outputFile=test-results/tl108-session-final.json
& $qaNode node_modules/vitest/vitest.mjs run tests/auth-pages.test.tsx --testNamePattern '^(?!.*automated accessibility checks).*$' --reporter=json --outputFile=test-results/tl108-pages-final.json
& $qaNode node_modules/vite/bin/vite.js build
Invoke-WebRequest http://127.0.0.1:5174/login -UseBasicParsing
& $qaNode test-results/generate-tl108-report.mjs
\x60\x60\x60

First regular npm-cli.js run build was attempted using installed nvm npm and runtime PATH; its nested node failed EPERM lstat C:\\Users\\LapTop 1 (see log). Direct compiler/linter/Vite commands above succeeded. The existing development server already responded 200; it was not restarted and its mock browser data was not cleared. Test commands intentionally exit nonzero for the four retained defects. Running unfiltered npm test also runs excluded visual tests and must not be used for this restricted audit.

## Complete test results

Each automated case below links the executable procedure and the actual JSON assertion result. The test title is its expected behavior; PASS means its exact assertions passed, not that every feature in the wider checklist is proven. Characterization cases explicitly describe limitations. For line1 references on parameterized cases, use the named test title in that file; interpolated titles may not occur literally in source. Manual/browser/backend cases include separate procedure, expected/actual result and evidence. Total registry and status counts are generated from these rows.

| Test ID | Feature | Description | Preconditions | Steps | Expected | Actual | Status | Severity if failed | Evidence | Related source |
|---|---|---|---|---|---|---|---|---|---|---|
`
writeFileSync('TL-108-TEST-REPORT.md', prefix + rows.map(row => '| ' + [row.id, row.feature, row.description, row.preconditions, row.steps, row.expected, row.actual, row.status, row.severity, row.evidence, row.source].map(escape).join(' | ') + ' |').join('\n') + '\n')
writeFileSync('test-results/tl108-case-registry.json', JSON.stringify({ counts, automated: { executed: automated.length, passed: automated.filter(row => row.status === 'PASS').length, failed: automated.filter(row => row.status === 'FAIL').length }, cases: rows }, null, 2))
process.stdout.write(JSON.stringify({ counts, automated: automated.length, total: rows.length }) + '\n')
