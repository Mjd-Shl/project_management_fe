# TL-108 review fixes

Date: 2026-12-04. This supplements the historical `TL-108-TEST-REPORT.md`.

## Current result: invitation and failed-logout fixes (BUG-002 / BUG-004)

Both remaining frontend defects are fixed. The earlier sections below retain historical test totals and findings.

- Invitation eligibility uses `session.user.email`, not `state.profile.email`. Missing/empty identities fail closed; email case and outer whitespace are normalized. The store rechecks the current record and its Pending status at action time. Acceptance marks the invitation consumed; cancelled, unknown, mismatched and repeated attempts are refused. The mock alias resolves to the actual invitation record so consumption is tracked. Actual backend invitation authorization remains required; this local prototype does not grant server membership.
- Logout immediately clears the access token and private workspace cache. A non-sensitive localStorage marker, `taskline.logout-intent`, stores only `pending` or `signed-out`. Startup suppresses refresh while marked. Failed invalidation retries on startup/online and before a new explicit login/signup, with one shared logout request. Login/signup waits for pending invalidation to finish and clears the marker only after successful authentication. Existing late-login/restore/profile response guards remain effective. Cross-tab storage events clear local authenticated/private state.
- No access token, refresh token, password, email or user information is persisted by the marker. With blocked/unwritable browser storage, current-tab suppression still works; persistence across reload cannot be guaranteed. A failed server request cannot itself revoke the server credential, and server invalidation remains pending until a successful retry. This is not cross-tab refresh-token rotation coordination.

### Verification checklist

| Check | Result |
|---|---|
| Focused auth/invitation/state regressions | **116 PASS, 0 FAIL** — [evidence](test-results/tl108-invite-logout-fix.json) |
| Full applicable functional suite | **406 PASS, 0 FAIL**, 12 filtered — [evidence](test-results/tl108-all-fixes-final.json) |
| Former BUG-001 / BUG-002 / BUG-003 / BUG-004 regressions | **PASS**, retained and executed |
| Wrong/missing account and editable profile spoofing | **PASS** |
| Matching-account acceptance, consumption, cancellation and re-use refusal | **PASS** |
| Failed logout followed by module reload | **PASS**, no refresh request sent; server logout retried |
| Online retry and concurrent logout deduplication | **PASS** |
| New login waits for pending logout; failed login preserves marker | **PASS** |
| Successful explicit login/signup clears marker | **PASS** |
| Private cache clearing and other-tab sign-out event | **PASS** |
| Storage-unavailable current-tab fallback | **PASS** |
| TypeScript app/tooling, ESLint, production build | **PASS**; existing build warnings remain |
| Visual/responsive/contrast tests | **EXCLUDED**, per existing testing restriction |
| Actual browser reload/storage inspection and live backend verification | **NOT RUN**; module reload and storage events are simulated, not a real-browser claim |
| Academy submission | **NOT DONE**; live backend/browser verification is still pending |

Reproduction uses the same compatible Node executable and filtered full Vitest command documented below, with output file `test-results/tl108-all-fixes-final.json`. Focused command: `vitest run tests/auth-session.test.ts tests/tl108-routing-audit.test.tsx tests/workspace-store.test.ts --reporter=json --outputFile=test-results/tl108-invite-logout-fix.json`. No backend or design changes were made.

## Follow-up: workspace identifier fix (BUG-001)

Implemented separately after the authentication review fixes below. Workspace URLs now pass their ID to initialization. API mode requests that exact workspace rather than selecting the first workspace. Switching IDs clears prior workspace data and invalidates pending loads. The shell withholds the previous workspace's content while switching, and uses the existing empty-state component for 404/not-found and 403/access-denied results. Mock mode rejects unknown IDs instead of serving Atlas Studio under an arbitrary URL. This frontend check does not replace server authorization.

- Focused workspace/state/navigation tests: **75 passed, 0 failed**, 6 filtered — [evidence](test-results/tl108-workspace-routing-fix.json).
- Final functional suite: **385 passed, 2 failed**, 12 filtered — [evidence](test-results/tl108-workspace-fix-full.json). The only remaining failures are BUG-002 (invitation identity) and BUG-004 (network-failed logout).
- App/tooling TypeScript, changed-file ESLint, and production build: **PASS**. Existing build warnings remain.
- Added ten workspace identity cases covering every workspace route, valid-to-invalid navigation and return, 403/404, an explicitly requested different API workspace, and stale-response isolation. Updated the original BUG-001 case to await the load result before checking that the error page exposes no prior account/workspace chrome.
- Browser/live backend verification: **not performed**. API outcomes were simulated with isolated test responses; the two unrelated defects remain unchanged.

The sections below retain the earlier authentication-review results as a chronological record.

## Changes

- Copied `openapi.yaml` unchanged from `project_management_be/main`, commit `89920df24d8557be0ab9cb42754fccfab811a495`, then regenerated `src/apis/schema.d.ts` using the existing openapi-typescript CLI. SHA-256 of both source and copied contract: `7DBEBF6D3E68418E59B0CDF44C8AA9A865AF475233D652988EA6C26EBD2BC765`.
- Startup restore accepts the token-only refresh response, sets the in-memory token, and fetches `GET /api/v1/me` before exposing authenticated content. It does not restore tokens from storage. Logout/newer-session guards cover the added profile request. If that request itself refreshes after a 401, the newer token is retained.
- Auth field mapping accepts strings and legacy arrays, preserves complete messages, and safely falls back for null/invalid details. Signup's separate duplicate-email branch now uses the same normalization and preserves other field errors. The older project form also accepts either representation.
- Signup/reset require at least eight Unicode code points. Six- and seven-character passwords are rejected before submission; eight-character values meeting the existing composition rules pass. Existing-account login rules remain unchanged.
- Auth mocks now return token-only refresh, expose `/api/v1/me`, return string registration field errors, use registration HTTP 201 and logout HTTP 200. They still use the documented permissive development identity and readable mock session flag, not a production JWT or HttpOnly refresh credential.
- Added Node `>=22.22.2` engines metadata in package/lock files and `.nvmrc` pin `22.22.2`. Tests here ran on bundled Node `24.22.1`. The installed jsdom release supports `^22.22.2 || ^24.15.0 || >=26.0.0`; Node 22.13 is unsuitable.

## Contract boundaries

The backend contract uses server-relative paths with `/api/v1` in its server URL. `src/apis/contract.ts` normalizes auth paths for the existing client. The new backend contract also changes unrelated product shapes/operations. Existing product prototypes are explicitly archived in `prototype-schema.d.ts` and `mocks/prototype-operations.json`; they are not represented as migrated real backend operations. Prototype handler coverage remains strict against that inventory, and supported auth paths/methods are separately checked against the copied backend contract. Full product API migration remains separate work.

Backend main's register controller returns `{data:{user,accessToken}}`, but its OpenAPI register response documents `{data:User}`. The copied contract is not edited to conceal this upstream discrepancy. Existing registration handling accepts a session envelope, or logs in after a user-only registration response.

The requested number/special-character rules remain frontend policy. Backend main currently enforces minimum length only; matching backend composition enforcement requires agreement and a backend change. No message was sent to the backend owner.

## Verification checklist

| Check | Result |
|---|---|
| Exact backend contract copy/hash | PASS |
| Regenerate API types | PASS |
| Token-only refresh then bearer-authenticated `/me` | PASS — MSW regression |
| Concurrent startup restore sends one refresh and one profile request | PASS |
| Invalid/unavailable profile recovery and retry | PASS |
| Logout while restored profile is pending cannot resurrect session | PASS |
| Profile 401 refresh retains the newest access token | PASS |
| Complete string email/password errors and correction/retry | PASS — rendered form regression |
| Legacy array error compatibility | PASS |
| Null server error details handled without throwing (prior BUG-003) | PASS |
| Eight-character boundary; six/seven rejected | PASS |
| Node engines and lockfile synchronized | PASS — metadata checked; clean install not rerun |
| TypeScript app and tooling | PASS |
| ESLint | PASS |
| Production build | PASS — existing bundle-size/dynamic-import warnings remain |
| Functional suite | 374 PASS, 3 FAIL; 12 existing cases filtered |
| Visual/contrast/responsive tests | EXCLUDED under the existing testing restriction; contrast file excluded before collection |
| Live backend reload/login verification | NOT RUN — backend source/contract inspected; no live database test claimed |
| Actual browser lifecycle checks | NOT RUN — earlier browser host unavailable; no new browser claim |
| Academy submission | NOT DONE — outstanding functional failures remain; no review-ready submission claimed |

Actual execution evidence: [final functional results](test-results/tl108-review-final.json). Focused auth/client/mock regression run: [results](test-results/tl108-review-regression.json), 290 passed, 0 failed, 8 filtered; the subsequent full functional run also includes the routing tests and known failures.

The remaining failures were preserved, not skipped in the full functional run:

- BUG-001: nonexistent workspace URL renders current workspace data.
- BUG-002: invitation acceptance does not compare the authenticated account to the invited account.
- BUG-004: network-failed logout can restore the still-valid server/mock refresh session later.

These are distinct from the three requested compatibility fixes. No merge or academy submission was performed.

## Reproduce

The environment's normal npm wrapper selects an incompatible/restricted older Node runtime, so the existing tools were invoked with the bundled compatible Node:

```powershell
$qaNode = 'C:/Users/LapTop 1/AppData/Local/OpenAI/Codex/runtimes/cua_node/bbc9141fe9f920ac/bin/node.exe'
& $qaNode node_modules/openapi-typescript/bin/cli.js openapi.yaml -o src/apis/schema.d.ts
& $qaNode node_modules/typescript/bin/tsc --noEmit
& $qaNode node_modules/typescript/bin/tsc -p tsconfig.tools.json --noEmit
& $qaNode node_modules/eslint/bin/eslint.js .
& $qaNode node_modules/vitest/vitest.mjs run --exclude tests/auth-contrast.test.ts --testNamePattern '^(?!.*(?:collapses and expands the desktop sidebar|opens a mobile navigation drawer|automated accessibility checks|workspace accessibility semantics)).*$' --reporter=json --outputFile=test-results/tl108-review-final.json
& $qaNode node_modules/vite/bin/vite.js build
```

With a correctly selected Node version, use `npm run api:types`, `npm run typecheck`, `npm run lint` and `npm run build`; use the same filtered Vitest command for the restricted functional audit. Full functional tests deliberately exit 1 for the three remaining failures. Do not interpret those as a clean test run. For real backend testing, set `VITE_USE_MOCKS=false` and the actual backend origin; the development-only local mock setting must not be active for that verification.

## Security questions

1. **Memory instead of localStorage:** a stored bearer token survives reloads and remains available to any JavaScript executing on that origin. Keeping it in memory reduces persistent token exposure; it does not make active XSS harmless. On reload, the browser sends the real backend's HttpOnly refresh cookie with the refresh request. The response supplies a fresh in-memory access token, then `/me` supplies the user. The cookie is the persistent credential, not a persisted access token.
2. **safeReturnPath:** this prevents an attacker turning the post-login destination into an open redirect. It rejects `//evil.com` and falls back to `/`. Without the check, a malicious login link could send the user to an attacker-controlled site after successful authentication, making a phishing flow look trustworthy. It does not replace server authorization.
3. **Refresh reuse:** requests in one client instance share `refreshPromise`, so simultaneous 401s wait for one rotation. Session-version checks also let a late 401 retry with the already-updated token instead of rotating again. Two browser tabs have separate memory and separate promises but share the cookie, so they can still submit the same old refresh credential concurrently and trigger reuse detection. Preventing that needs coordination across tabs, such as a cross-tab lock plus a way to distribute the refreshed session state; the current module-local promise does not provide it.
