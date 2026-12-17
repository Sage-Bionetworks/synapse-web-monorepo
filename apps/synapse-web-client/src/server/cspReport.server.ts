import {
  type ClientInfo,
  type ClientLogReadResult,
  optString,
  toLogLine,
} from './clientLog.server'
import { isJsonObject, type JsonObject } from './json.server'

/** Limits how many log lines a single request can produce; entries past this are ignored */
export const MAX_REPORTS_PER_REQUEST = 50

/** Larger report requests are rejected with 413 */
export const MAX_CSP_REPORT_BODY_BYTES = 256 * 1024

// The parts of an RFC 3986 URI reference that java.net.URI exposes as scheme, raw authority and raw path. Parsed by
// hand rather than with URL, which drops default ports and normalizes paths
const URI_PATTERN = /^([a-z][a-z\d+.-]*):(?:\/\/([^/?#]*))?([^?#]*)/i

function parseAbsoluteUri(
  href: string | undefined,
): { scheme: string; authority?: string; path: string } | undefined {
  const match = href === undefined ? null : URI_PATTERN.exec(href)
  return match
    ? { scheme: match[1], authority: match[2], path: match[3] }
    : undefined
}

/**
 * The URL's route template, or undefined if it isn't an absolute hierarchical URL:
 * - `https://www.synapse.org/PasswordResetSignedToken:abc` → `/PasswordResetSignedToken:{token}`
 * - `https://www.synapse.org/Synapse:syn123/wiki/456` → `/Synapse:{token}`
 * - `https://www.synapse.org/` → `/`
 */
export function toUrlTemplate(href: string | undefined): string | undefined {
  const uri = parseAbsoluteUri(href)
  // An opaque URI (e.g. `about:blank`, `data:…`) has no path
  if (!uri || (uri.authority === undefined && !uri.path.startsWith('/'))) {
    return undefined
  }
  const first = uri.path.split('/').find(segment => segment !== '') ?? ''
  const colon = first.indexOf(':')
  return colon === -1 ? `/${first}` : `/${first.slice(0, colon)}:{token}`
}

/** The URL's host (e.g. `www.synapse.org`), or undefined if it isn't an absolute URL with one */
export function toDomain(href: string | undefined): string | undefined {
  const authority = parseAbsoluteUri(href)?.authority
  if (!authority) {
    return undefined
  }
  const hostAndPort = authority.slice(authority.lastIndexOf('@') + 1)
  const host = hostAndPort.startsWith('[')
    ? hostAndPort.slice(0, hostAndPort.indexOf(']') + 1)
    : hostAndPort.split(':')[0]
  return host || undefined
}

/** The URL's scheme and authority as written (e.g. `https://www.synapse.org:443`), or undefined if it has none */
export function toOrigin(href: string | undefined): string | undefined {
  const uri = parseAbsoluteUri(href)
  return uri?.authority === undefined
    ? undefined
    : `${uri.scheme}://${uri.authority}`
}

/**
 * A resource URL without its query and fragment, which can hold secrets (e.g. S3 signatures), and without any route
 * token:
 * - `https://bucket.s3.amazonaws.com/f?X-Amz-Signature=…` → `https://bucket.s3.amazonaws.com/f`
 * - `https://dev.synapse.org:443/Synapse:syn123` → `https://dev.synapse.org:443/Synapse:{token}`
 * - `https://www.synapse.org/generated/foo.js` and `inline` are unchanged
 */
export function scrubResourceUrl(url: string): string {
  const withoutQuery = url.split(/[?#]/, 1)[0]
  const template = toUrlTemplate(withoutQuery)
  return template?.endsWith(':{token}')
    ? `${toOrigin(withoutQuery) ?? ''}${template}`
    : withoutQuery
}

// Each list has both the report-to (e.g. documentURL) and report-uri (e.g. document-uri) field names
// Page URLs: the route can hold a token (e.g. /PasswordResetSignedToken:abc), so only the template is kept
const PAGE_URL_KEYS = ['documentURL', 'document-uri', 'referrer']
// Safari sends the page URL, token included, as sourceFile for inline scripts (SWC-8178)
const RESOURCE_URL_KEYS = [
  'blockedURL',
  'blocked-uri',
  'sourceFile',
  'source-file',
]

function scrubReportBody(reportBody: JsonObject): JsonObject {
  const scrubbed = { ...reportBody }
  for (const key of PAGE_URL_KEYS) {
    if (key in scrubbed) {
      scrubbed[key] = toUrlTemplate(optString(scrubbed, key))
    }
  }
  for (const key of RESOURCE_URL_KEYS) {
    if (key in scrubbed) {
      scrubbed[key] = scrubResourceUrl(optString(scrubbed, key) ?? '')
    }
  }
  return scrubbed
}

function toViolationLine(
  timestamp: Date,
  reportBody: JsonObject,
  url: string | undefined,
  client: ClientInfo,
  receivedAt: Date,
): JsonObject {
  return toLogLine(
    {
      timestamp: timestamp.toISOString(),
      severityText: 'WARN',
      eventName: 'csp.violation',
      body: scrubReportBody(reportBody),
      attributes: {
        'url.template': toUrlTemplate(url),
        'url.domain': toDomain(url),
        // From the unscrubbed body, whose referrer scrubbing replaces with its template
        'synapse.referrer.origin': toOrigin(optString(reportBody, 'referrer')),
      },
    },
    client,
    receivedAt,
  )
}

/** org.json's optLong: numbers and numeric strings, truncated; anything else is 0 */
function toAgeMs(age: unknown): number {
  const ms = Math.trunc(Number(age))
  return Number.isFinite(ms) ? ms : 0
}

/**
 * Reads each CSP violation in a report request as a `csp.violation` client log line, with page and resource URLs
 * scrubbed of tokens and secrets. 400 with no lines when the content type isn't `application/reports+json` or
 * `application/csp-report`, or the body isn't one of the report shapes; else 204, since browsers stop sending
 * reports to an endpoint that answers anything other than 2xx.
 *
 * The body's shape, not its content type, decides how it is read, since browsers don't always send the content type
 * the spec pairs with their format: a report-to array, a report-uri `{"csp-report": {...}}` object, or a single
 * report-to entry.
 */
export function readCspReports(
  contentType: string | null,
  text: string,
  client: ClientInfo,
  receivedAt: Date,
): ClientLogReadResult {
  const rejected: ClientLogReadResult = { status: 400, logLines: [] }
  // A prefix match accepts parameters such as "; charset=utf-8"
  if (
    !contentType?.startsWith('application/reports+json') &&
    !contentType?.startsWith('application/csp-report')
  ) {
    return rejected
  }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return rejected
  }
  // Safari (seen in 18.5) sends a single report-to entry, not in an array, as application/csp-report (SWC-8178)
  if (isJsonObject(json) && !('csp-report' in json)) {
    json = [json]
  }
  if (Array.isArray(json)) {
    const logLines: JsonObject[] = []
    // Other report types (e.g. deprecation) and malformed entries are skipped, so one bad entry doesn't fail the batch
    for (const report of json.slice(0, MAX_REPORTS_PER_REQUEST)) {
      if (
        !isJsonObject(report) ||
        optString(report, 'type') !== 'csp-violation' ||
        !isJsonObject(report.body)
      ) {
        continue
      }
      // age is how many milliseconds before receipt the violation happened; clamped to [0, receivedAt] for clock
      // drift and so the timestamp stays a valid date
      const received = receivedAt.getTime()
      const ageMs = Math.min(Math.max(0, toAgeMs(report.age)), received)
      logLines.push(
        toViolationLine(
          new Date(received - ageMs),
          report.body,
          optString(report, 'url'),
          client,
          receivedAt,
        ),
      )
    }
    return { status: 204, logLines }
  }
  if (isJsonObject(json) && isJsonObject(json['csp-report'])) {
    const cspReport = json['csp-report']
    // This format has no age, so the report is stamped with the time it was received
    return {
      status: 204,
      logLines: [
        toViolationLine(
          receivedAt,
          cspReport,
          optString(cspReport, 'document-uri'),
          client,
          receivedAt,
        ),
      ],
    }
  }
  return rejected
}
