# synapse-web-client

The React Router (framework mode) Synapse web client, replacing the GWT SynapseWebClient. It server-renders every page and answers the `/Portal/*` endpoints that the GWT servlets used to serve.

## Environment variables (runtime)

| Variable                 | Default | Purpose                                                                                                                                                                                                                                                                                             |
| ------------------------ | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SYNAPSE_STACK`          | unset   | Backend stack (e.g. `prod`, `dev`). With `SYNAPSE_STACK_INSTANCE`, names the AppConfig application the feature flags come from: `${SYNAPSE_STACK}-${SYNAPSE_STACK_INSTANCE}-portal-AppConfigApp`, environment `…-portal-environment`, profile `…-portal-configurations` (the same flags GWT reads). |
| `SYNAPSE_STACK_INSTANCE` | unset   | Backend stack instance (e.g. `614`). It changes with every weekly backend release, so it is set at deploy. If either stack variable is unset, or AppConfig can't be read, every feature flag is off (`{}`).                                                                                         |

AWS credentials come from the SDK's default provider chain (the ECS task role in production). Feature flags are read from AppConfig in `us-east-1`.

## Logs

The server writes to stdout; ship it to CloudWatch Logs with the `awslogs` log driver. Each browser error sent to `/Portal/log` and each CSP report sent to `/Portal/csp-report` is one line, `[org.sagebionetworks.web.ClientLog] - {json}`, the same prefix and JSON GWT wrote. The CloudWatch Logs Insights queries in GWT's `devdocs/ClientLogs.md` work unchanged once you select the ECS service's log group instead of the Beanstalk `SERVICE` group, e.g.:

```
fields @timestamp, @message
| filter @message like /\[org.sagebionetworks.web.ClientLog\]/
| parse @message /"eventName":"(?<eventName>[^"]*)"/
| stats count(*) by eventName, bin(1d)
```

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

### Not ported

- GWT-RPC services (`/Portal/synapseclient`, `challengeclient`, `dataaccessclient`, `userprofileclient`, `users`, `stackConfig`, `linkedin`, `discussionforumclient`) and `/Portal/xsrf`: only the GWT client called them.
- `/Portal/oauth2callback` and `/Portal/oauth2AliasCallback`: sign-in is browser-side in synapse-react-client (the provider redirects to the app root with `?provider=…&code=…`) and in the accounts app. **Before removing the provider-console entries, the owners of the Google, ORCID and Arcus OAuth clients must confirm that no live client redirects to `/Portal/oauth2callback`.**
- `/Portal/fileresolver` (only GWT's Biodalliance renderer used it), `/Portal/versions` (the footer reads `/repo/v1/version`), `/Portal/discussion/messageUrl` (the generated client gets message URLs directly), `/Portal/slack`, `/Portal/fileUploaderJnlp`, `/Portal/junithost/*` and `/Portal/remote_logging`.
- Filters handled by infrastructure: the HTTPS redirect (`SSLFilter`, CloudFront's viewer protocol policy) and GWT's cache, content-type and timing filters. HSTS, `X-Frame-Options` and `X-Content-Type-Options` are set by the app.
