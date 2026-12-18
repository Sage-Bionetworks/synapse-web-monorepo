# synapse-web-client End-to-End Tests

Playwright tests for [synapse-web-client](../synapse-web-client), the React Synapse web client. They run against the production server (`node server.js`) of the app's one build, started against the backend **dev stack** (`repo-dev.dev.sagebase.org`), with SageAccountWeb (OneSage) from the same commit for sign-in. The specs were ported from SynapseWebClient's (GWT) `e2e/` suite.

## Projects

| Project                         | Specs                       | Needs                                                        |
| ------------------------------- | --------------------------- | ------------------------------------------------------------ |
| `server`                        | `src/server.spec.ts`        | The app only; no browser, no Synapse, no `ADMIN_PAT`         |
| `chromium`, `firefox`, `webkit` | every other `src/*.spec.ts` | The app, OneSage, the dev stack and, to sign in, `ADMIN_PAT` |

`server.spec.ts` checks the server's own contracts over HTTP (`/healthz`, `/robots.txt`, `/Portal/featureflags`, the `/Portal.html` and `/register` redirects, the crawler page's `<title>`, the Content Security Policy and its nonce). None of them call Synapse.

## Running locally

1. Create an admin user on the backend dev stack named `swc-e2e-admin-{your-name}`, then a personal access token for it with View, Download and Modify permissions.
2. Create `apps/synapse-web-client-e2e/.env` (git-ignored):

   ```bash
   ADMIN_PAT=<the admin's PAT>
   # Optional: run as CI does (retries, 1 worker, 60 s expect timeout, no traces)
   # CI=true
   ```

   `ADMIN_PAT` is only needed by the tests that sign in; they fail with a message naming it when it is missing. The app and the helpers always call the dev stack: it is the only stack whose admin API creates test users, and OneSage is built for it.

3. Build the app and OneSage: `pnpm app:build` (from this directory). It runs `nx run synapse-web-client:build` and `nx run SageAccountWeb:build --mode=development`, which also builds `@sage-bionetworks/synapse-client`, the generated client the helpers call. Playwright doesn't build; rebuild after changing the app.
4. Run the tests:

   ```bash
   pnpm e2e:server     # server project only; starts only the app
   pnpm e2e:chromium   # browser specs in Chromium
   pnpm e2e            # every project
   pnpm e2e --project=firefox --workers=1 --retries=0 --trace=on src/homepage.spec.ts   # a new spec, while writing it
   ```

Playwright's `webServer` starts the app at `http://127.0.0.1:8889` (`PORT=8889 TRUSTED_PROXY_COUNT=0 SYNAPSE_REPO_ENDPOINT=https://repo-dev.dev.sagebase.org SYNAPSE_PORTAL_ENDPOINT=http://127.0.0.1:8889/ pnpm --filter synapse-web-client start`) and OneSage at `http://127.0.0.1:3000` (`vite preview` of SageAccountWeb's build). Both are reused if they are already running (except on CI), so you can keep them up in other terminals between runs; start a reused app with those variables. `SWC_E2E_SERVER_ONLY=true` (set by `pnpm e2e:server`) skips OneSage, which the server project doesn't need.

The origins live in `src/helpers/origins.ts`, the only place with `http://` URLs. Port 8889 rather than GWT's 8888, which is tinyproxy's default port. On `127.0.0.1`, synapse-react-client sends sign-in to OneSage on port 3000 of the same host (`getOneSageBaseUrl`), and keeps the session in a JavaScript cookie that both ports share. The app is started with its own origin as its portal endpoint (`SYNAPSE_PORTAL_ENDPOINT`), so the browser calls the app's `/Portal/*` endpoints rather than GWT's on dev.synapse.org, and the Content Security Policy allows that origin.

Reports: `pnpm e2e:report` opens the HTML report. To view a CI report, download the `html-report--attempt-N` artifact from the workflow run, unzip it into `playwright-report/` and run `pnpm e2e:report`.

## Helpers and fixtures

### Fixtures (`src/fixtures/authenticatedUserPages.ts`)

Import `testAuth` instead of `test` for specs that sign in. Fixture names match GWT's, so its specs port 1:1.

- `users` (worker): creates the users in `src/helpers/userConfig.ts` through the admin API (`POST /repo/v1/admin/user`), one regular and one validated, with unique names and passwords, and certifies them. Each value has the `userId` and the `accessToken` the API issued. After the worker's tests, deletes their verification submissions and the users; a failure to delete is logged, not fatal.
- `storageStatePaths` (worker): signs each user in once by setting synapse-react-client's session cookie to the user's `accessToken` (`signInWithSessionCookie`), accepts the site's cookies, and saves the browser state to `playwright/.auth/<browser>_<worker>_<user>.json`, deleted after the run.
- `userPage`, `validatedUserPage` (test): a page in a fresh context signed in as that user.

The fixtures never type a password: Playwright titles a `fill` step with the value it types, so a typed password would appear in the report. Only the signed-in homepage test signs in through OneSage's form (`loginTestUser`), as the user of its test-scoped `oneSageUser` fixture (`src/homepage.spec.ts`). That user owns nothing, and the fixture's teardown deletes it, even after the test fails or times out.

Users are created per worker and browser, so tests in parallel never share one.

### Helpers (`src/helpers/`)

- `synapseApi.ts`: `createSynapseClient(accessToken?)`, the generated `SynapseClient` of `@sage-bionetworks/synapse-client` for the dev stack, signed in as the token's user or anonymous; a non-2xx response rejects with a `SynapseClientError`. The helpers call its operations, which replace GWT's `window.SRC` calls: the React app exposes no such global, so every API call runs in Node. Only the admin API that creates and deletes test users isn't in the OpenAPI spec, so `testUser.ts` calls it with a Playwright request.
- `testUser.ts`: `getAdminPAT`, user creation/certification/deletion, `signInWithSessionCookie`, `loginTestUser`, `acceptSiteCookies`, `expectAuthenticatedNavDrawerLoaded`, `DASHBOARD_PATH`, `goToDashboard`/`goToDashboardPage`/`reloadDashboardPage`.
- `entities.ts`: `generateEntityName`, `entityUrlPathname`, `getEntityIdFromPathname`, `createProject`, `createFolder`, `uploadFile` (multipart upload, one part for files up to 5 MiB, as synapse-react-client uploads), `createFile`, `createWikiPage`, `getEntity`, `getEntityFileHandleId`, `deleteEntity`, `deleteProject` (skipping the trash can), `deleteFileHandle`, `deleteFileHandleWithRetry`.
- `acl.ts`: `addUserToEntityACL`.
- `setupTeardown.ts`: `setupProject(users, creator)`, `setupProjectWithPermissions(users, creator, accessor, permissions)`, `teardownProjectsAndFileHandles(projects, fileHandleIds)` (as the admin). Call them from `testAuth.beforeAll(async ({ users }) => …)` and `afterAll`.
- `utils.ts`: `waitForAppReady` (replaces GWT's wait for its "Loading…" page: waits until the page's `main` has no spinner left, which means the page hydrated and its view loaded), `dismissAlert`, `dismissHoverCards`.
- `origins.ts`: `APP_ORIGIN`, `ONE_SAGE_ORIGIN`, `DEV_REPO_ENDPOINT`.

`favorites.spec.ts` uses a fixed public project on the dev stack, `swc-e2e-test-project` (`syn12366772`), owned by the dev stack's `swc-e2e-admin` user; it must stay public.

Spec-specific helpers go in their own files under `src/helpers/`. `playwright.config.ts` exports `defaultExpectTimeout` (60 s on CI, 5 s locally) and `defaultTestTimeout` (2 min) for helpers that need longer waits.

## Writing tests

### Test isolation

Playwright runs tests in parallel, within a file and across files, so every test must be able to run alongside the others. Put sequential steps of one flow in `test.step`s inside one test.

### Run isolation and cleanup

Every run writes to the same dev stack. Users are unique per run, so user-namespaced objects can't collide, but projects, teams and users must have names unique across Synapse: use `generateEntityName` or a UUID. Delete what a spec creates in `afterAll` (as the admin, so it works after a failure) before the users are deleted: a user that still owns objects can't be deleted. **Known leak:** users that created a table can't be deleted ([PLFM-8179](https://sagebionetworks.jira.com/browse/PLFM-8179)); they stay on the dev stack, which is accepted.

### Traces

Traces record network requests and API calls, including the session cookies the fixtures set, the homepage test's typed password and the admin PAT of the test-user requests. CI uploads reports as artifacts of a public repository, so traces are **off on CI** and `on-first-retry` locally. Don't turn them on in CI here; to trace a CI failure, run the workflow in a private repository. `DEBUG=pw:api` also logs typed values, including credentials.

### Common issues

- Await every auto-retrying assertion (`await expect(…).toBeVisible()`).
- Wait for elements in the order they appear; CI is slower than a laptop.
- Check an input's value (`toHaveValue`) before submitting its form, so a fast test doesn't submit an empty field.
- Close pages and contexts you open yourself.

## CI

`.github/workflows/end-to-end-test-synapse-web-client.yml` runs on pull requests to `main` and pushes to `main` when this project is affected (`nx.implicitDependencies` in `package.json` names `synapse-web-client` and `SageAccountWeb`, so any change to either app or their dependencies counts). It builds with `pnpm app:build` in the Playwright container matching the locked `@playwright/test` version, then always runs the `server` project. With the `ADMIN_PAT` secret, it also runs Chromium on pull requests and every browser on `main`; pull requests from forks get no secrets and run only the `server` project. The HTML report is the `html-report--attempt-N` artifact, uploaded unless the run was cancelled.
