# synapse-web-client

The React Router (framework mode) Synapse web client, replacing the GWT SynapseWebClient. It server-renders every page and answers the `/Portal/*` endpoints that the GWT servlets used to serve.

## Running

```bash
# Development server with HMR on port 3002 (builds workspace dependencies first), against the dev stack
SYNAPSE_REPO_ENDPOINT=https://repo-dev.dev.sagebase.org SYNAPSE_PORTAL_ENDPOINT=https://dev.synapse.org/ \
  pnpm nx run synapse-web-client:dev

# Production build, then the production server on PORT (default 3000)
pnpm nx run synapse-web-client:build
cd apps/synapse-web-client && pnpm start
```

`pnpm start` runs `server.js`, which reads the environment and listens with the Express 5 app from `server/createApp.js`. The app compresses responses, serves `build/client` statically (`/assets/*` with a one-year immutable cache, other files for an hour) and hands every other request to the React Router build in `build/server`. Both are plain JavaScript so Node.js 22 runs them without a compile step; their JSDoc types are checked by `pnpm type-check` and they are linted with the rest of the app. On `SIGTERM` the server stops accepting connections, lets in-flight responses finish and exits, or exits after 25 seconds (ECS kills the task 30 seconds after `SIGTERM` by default).

### Synapse stack

One build serves every Synapse stack. Like GWT's `StackEndpoints`, the server picks each request's stack from the host in its `Host` header, so Synapse-Stack-Builder can move an environment from staging.synapse.org to www.synapse.org without a redeploy:

| Host                  | Repository                               | Portal endpoint                |
| --------------------- | ---------------------------------------- | ------------------------------ |
| `staging.synapse.org` | `https://repo-staging.prod.sagebase.org` | `https://staging.synapse.org/` |
| `tst.synapse.org`     | `https://repo-tst.prod.sagebase.org`     | `https://tst.synapse.org/`     |
| `dev.synapse.org`     | `https://repo-dev.dev.sagebase.org`      | `https://dev.synapse.org/`     |
| any other host        | `https://repo-prod.prod.sagebase.org`    | `https://www.synapse.org/`     |

`SYNAPSE_REPO_ENDPOINT` and `SYNAPSE_PORTAL_ENDPOINT` (see below) replace that choice for every request, like GWT's repository endpoint system property. The stack sets the Content Security Policy's Synapse origins, the repository the server calls, and `window.SRC_OVERRIDE_ENDPOINT_CONFIG`, which the page sets before synapse-react-client loads. On the server, synapse-react-client's `getEndpoint` answers with the stack of the request it runs for (entry.server registers a `setEndpointConfigResolver` that reads an `AsyncLocalStorage`, which its `instrumentations` set per request), so concurrent requests for different hosts don't share one.

### Docker

The image is built from the repository root, because the app builds its workspace dependencies (synapse-client, synapse-react-client, …) inside the image. One image serves every stack:

```bash
docker build -f apps/synapse-web-client/Dockerfile -t synapse-web-client .
docker run --rm -p 3000:3000 -e SYNAPSE_STACK=prod -e SYNAPSE_STACK_INSTANCE=614 synapse-web-client
```

- `Dockerfile.dockerignore`, next to the Dockerfile, is the ignore file BuildKit uses for this build. It keeps host `node_modules`, build output and generated sources out of the context.
- The runtime stage is `node:22-slim` with the production dependencies only (`pnpm deploy --prod`), running as the unprivileged `node` user. Its `HEALTHCHECK` requests `/healthz`.

Building and publishing the image and deploying it are SWC-8200.

## Environment variables (runtime)

| Variable                  | Default                                       | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`                    | `3000`                                        | Port the server listens on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `NODE_ENV`                | `production` in the image and in `pnpm start` | React Router server mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `SYNAPSE_STACK`           | unset                                         | Backend stack (e.g. `prod`, `dev`). With `SYNAPSE_STACK_INSTANCE`, names the AppConfig application the feature flags come from: `${SYNAPSE_STACK}-${SYNAPSE_STACK_INSTANCE}-portal-AppConfigApp`, environment `…-portal-environment`, profile `…-portal-configurations` (the same flags GWT reads).                                                                                                                                                                                                                                                                       |
| `SYNAPSE_STACK_INSTANCE`  | unset                                         | Backend stack instance (e.g. `614`). It changes with every weekly backend release, so it is set at deploy. If either stack variable is unset, or AppConfig can't be read, every feature flag is off (`{}`).                                                                                                                                                                                                                                                                                                                                                               |
| `TRUSTED_PROXY_COUNT`     | `1` (ALB)                                     | Number of proxies in front of the task that add an `X-Forwarded-For` hop. Express's `trust proxy` uses it to take the client IP logged by `/Portal/log` and `/Portal/csp-report` (the right-most `X-Forwarded-For` hop not added by these proxies; none is logged when the header has fewer hops than this count) and the request URL's scheme (`X-Forwarded-Proto`), which is the scheme the app uses everywhere. The host always comes from `Host`; `X-Forwarded-Host` is ignored. It must match the deployment, or the logged client IP is wrong or client-controlled. |
| `SYNAPSE_REPO_ENDPOINT`   | unset                                         | With `SYNAPSE_PORTAL_ENDPOINT`, the Synapse stack every request calls, whatever its host (see [Synapse stack](#synapse-stack)): the repository's origin, e.g. `https://repo-dev.dev.sagebase.org`. For local development and the end-to-end tests; deployments leave both unset. The server refuses to start when only one of the two is set.                                                                                                                                                                                                                             |
| `SYNAPSE_PORTAL_ENDPOINT` | unset                                         | The web client of that stack, ending in `/`, e.g. `https://dev.synapse.org/`. synapse-react-client links to and calls `/Portal/*` on it.                                                                                                                                                                                                                                                                                                                                                                                                                                  |

AWS credentials come from the SDK's default provider chain (the ECS task role in production). Feature flags are read from AppConfig in `us-east-1`.

## Hosting

[Synapse-Stack-Builder](https://github.com/Sage-Bionetworks/Synapse-Stack-Builder) runs the image as the portal environment of each backend release (`portal-<stack>-<instance>-<number>`) on **ECS Fargate** (ARM64) behind the release's **Application Load Balancer**. Static **network load balancers**, one per hostname, forward www.synapse.org, staging.synapse.org and tst.synapse.org to a release's ALB. A release is promoted from staging to www by rebinding those network load balancers, without a redeploy, which is why the app picks its stack from `Host`. Stack-Builder takes the image tag as `org.sagebionetworks.ecs.image.tag.portal`.

### ALB and ECS

- The network load balancers pass TCP through and the ALB appends the client's address to `X-Forwarded-For`, so `TRUSTED_PROXY_COUNT` is 1. A proxy that adds a hop (e.g. CloudFront in front of the ALB) needs a higher count.
- The ALB must pass the viewer's `Host` through (it does by default): the app uses it to pick the Synapse stack, for the session cookie's `Domain` and for absolute URLs. It also sets `X-Forwarded-Proto` from its listener; the app marks the session cookie `Secure` only when that is `https`, and doesn't redirect HTTP itself.
- The image serves `/assets/*` itself with a one-year immutable `Cache-Control` (the files are content-hashed). Each release environment runs one image, so its pages and assets always match. Pages carry a per-request CSP nonce and the session-dependent `Cache-Control: private, no-store`, and `/Portal/*` responses depend on cookies and `Origin`, so a cache in front must never store HTML or `/Portal/*`. The app compresses responses itself (gzip/deflate per `Accept-Encoding`).
- Target group health check: `GET /healthz` → `200 ok` (`Cache-Control: no-store`). It doesn't call Synapse or AWS, so an outage elsewhere doesn't take the tasks out of service.
- Container port `PORT` (3000), plain HTTP. Set `SYNAPSE_STACK` and `SYNAPSE_STACK_INSTANCE` per release.
- Keep-alive: the server keeps idle connections open for 65 s (`keepAliveTimeout`, with `headersTimeout` at 66 s), longer than the ALB's 60-second idle timeout, so the ALB never sends a request on a connection the task has just closed (an intermittent 502). Raising the ALB's idle timeout needs these raised above it.
- Task role permissions: `appconfig:StartConfigurationSession` and `appconfig:GetLatestConfiguration` on the portal AppConfig application, environment and configuration profile above.

### Logs

The server writes to stdout; ship it to CloudWatch Logs with the `awslogs` log driver. Each browser error sent to `/Portal/log` and each CSP report sent to `/Portal/csp-report` is one line, `[org.sagebionetworks.web.ClientLog] - {json}`, the same prefix and JSON GWT wrote. The CloudWatch Logs Insights queries in GWT's `devdocs/ClientLogs.md` work unchanged once you select the ECS service's log group instead of the Beanstalk `SERVICE` group, e.g.:

```
fields @timestamp, @message
| filter @message like /\[org.sagebionetworks.web.ClientLog\]/
| parse @message /"eventName":"(?<eventName>[^"]*)"/
| stats count(*) by eventName, bin(1d)
```

When one of the server's own deadlines cuts a Synapse or S3 read short (a page's metadata, the Croissant index query or a Croissant file), it writes one warning line, `[place-metadata] <what> gave up after <ms> ms`, so a slow Synapse shows in the log. A crawler's own time running out isn't logged.

## Server endpoints

Every `/Portal/*` endpoint except `aliasredirector` answers CORS preflights. Allowlisted `*.synapse.org` origins (the CORS allowlist ported from GWT's `CORSFilter`) get their origin echoed, with credentials where the endpoint uses cookies; other origins get `*`.

| Path                             | Methods   | Replaces                       | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------- | --------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/Portal/sessioncookie`          | GET, POST | `InitSessionServlet`           | Reads (GET) or sets (POST `{"sessionToken"}`) the HttpOnly session cookie shared by every `*.synapse.org` app. POST answers 403 to an `Origin` that is neither allowlisted nor the app's own.                                                                                                                                                                                                                                                                            |
| `/Portal/featureflags`           | GET       | `AppConfigServlet`             | Feature flags from AppConfig as JSON, refreshed in the background every 5 minutes; the last flags read are served while a refresh runs or after it fails.                                                                                                                                                                                                                                                                                                                |
| `/Portal/log`                    | POST      | `LogServlet`                   | Browser error log → stdout (64 KiB limit).                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `/Portal/csp-report`             | POST      | `CSPReportServlet`             | CSP violation reports → stdout (256 KiB limit): 204 for every well-formed report (including skipped non-CSP entries), 400 for a wrong content type or malformed body, 413 over the limit.                                                                                                                                                                                                                                                                                |
| `/Portal/filehandleassociation`  | GET       | `FileHandleAssociationServlet` | Access-checked file URL: redirects to the presigned URL, or streams profile/team images and data access request attachments. Only HTTPS URLs on S3 endpoints (not other AWS services), Google Cloud Storage or the stack's Synapse file download host (`data.prod.sagebase.org`, `data.dev.sagebase.org` for dev) are streamed; any other URL is redirected, and an upstream redirect gets 502 instead of being followed. Other methods get 405 (`Allow: GET, OPTIONS`). |
| `/Portal/filehandle`             | GET       | `FileHandleServlet`            | Legacy file URLs (entity, wiki attachment, table cell, team icon, file handle): redirect only. The `redirect=` parameter isn't supported (it was an open redirect). Other methods get 405 (`Allow: GET, OPTIONS`).                                                                                                                                                                                                                                                       |
| `/Portal/aliasredirector?alias=` | GET       | `AliasRedirectorServlet`       | User alias → `/Profile:<id>`, team alias → `/Team:<id>`; an unknown or missing alias gets the app's not-found page (404). A page route, so no CORS or `OPTIONS`.                                                                                                                                                                                                                                                                                                         |
| `/<projectAlias>`                | GET       | `ProjectAliasServlet`          | Project alias → `/Synapse:<id>`, otherwise 404. Handled by the page route.                                                                                                                                                                                                                                                                                                                                                                                               |
| `/robots.txt`                    | GET       | `robots.txt`                   | Allows crawling on www.synapse.org; disallows everything on other hosts.                                                                                                                                                                                                                                                                                                                                                                                                 |
| `/healthz`                       | GET       | —                              | Health check, see above.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |

Pages also get per-place `<title>`, description, Open Graph and Twitter metadata in the server-rendered HTML, replacing GWT's `HtmlInjectionFilter`. Titles follow GWT's per-place formats and match the browser tab's title the page sets: an entity is `<name> - <ID> - <tab>` (a project without a wiki names no tab), a thread is its title, a profile `<first> <last> (<username>)`, a team `Team - <name>`, a search `Searching for: <terms>` and a team search `Searching for Team: <term>`. Each page's metadata has a 2-second deadline, after which the page gets the defaults. Visitors get descriptions shortened to 300 characters; crawlers get the full text, plus the page content GWT rendered for them, such as discussion thread replies (newest first, each capped at 2,000 characters, read 8 at a time) and datasets' Croissant JSON-LD. The Croissant index is refreshed in the background every 5 minutes, and the last index is served while it refreshes or after a refresh fails; the index query has a 60-second deadline and each Croissant file read a 10-second one, shared by every crawler waiting for it.

### Not ported

- GWT-RPC services (`/Portal/synapseclient`, `challengeclient`, `dataaccessclient`, `userprofileclient`, `users`, `stackConfig`, `linkedin`, `discussionforumclient`) and `/Portal/xsrf`: only the GWT client called them.
- `/Portal/oauth2callback` and `/Portal/oauth2AliasCallback`: sign-in is browser-side in synapse-react-client (the provider redirects to the app root with `?provider=…&code=…`) and in the accounts app. **Before removing the provider-console entries, the owners of the Google, ORCID and Arcus OAuth clients must confirm that no live client redirects to `/Portal/oauth2callback`.**
- `/Portal/fileresolver` (only GWT's Biodalliance renderer used it), `/Portal/versions` (the footer reads `/repo/v1/version`), `/Portal/discussion/messageUrl` (the generated client gets message URLs directly), `/Portal/slack`, `/Portal/fileUploaderJnlp`, `/Portal/junithost/*` and `/Portal/remote_logging`.
- Filters handled by infrastructure: the HTTPS redirect (`SSLFilter`, left to the load balancer's HTTP listener) and GWT's cache, content-type and timing filters. HSTS, `X-Frame-Options` and `X-Content-Type-Options` are set by the app.
