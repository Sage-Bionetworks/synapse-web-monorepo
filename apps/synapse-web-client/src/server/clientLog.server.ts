import type {
  ActionFunctionArgs,
  AppLoadContext,
  LoaderFunctionArgs,
} from 'react-router'
import { getMethodNotAllowedResponse, withCors } from './cors.server'
import { isJsonObject, type JsonObject } from './json.server'
import { readBodyWithLimit, RequestBodyError } from './readBodyWithLimit.server'

/** Prefix of every client log line on stdout; the CloudWatch queries in GWT's devdocs/ClientLogs.md filter on it */
export const CLIENT_LOG_PREFIX = '[org.sagebionetworks.web.ClientLog] - '

const SERVICE_NAME = 'synapse-web-client'

/** Larger log requests are rejected with 413 */
export const MAX_LOG_BODY_BYTES = 64 * 1024

/** The methods the client log routes handle */
export const CLIENT_LOG_ALLOWED_METHODS = 'POST, OPTIONS'

// OpenTelemetry SeverityNumber for each SeverityText
const SEVERITY_NUMBERS: Record<string, number> = {
  TRACE: 1,
  DEBUG: 5,
  INFO: 9,
  WARN: 13,
  ERROR: 17,
  FATAL: 21,
}

/**
 * The event names SWC and synapse-react-client send. Anything else is rejected, so clients can't add arbitrary
 * events to the log.
 */
export const ALLOWED_EVENT_NAMES: ReadonlySet<string> = new Set([
  'swc.uncaught_error',
  'swc.upload_error',
  'swc.module_load.error',
  'swc.module_load.inspection',
  'swc.module_load.recovery',
  'src.error_boundary',
])

/** Who sent a log request, as the server sees it */
export type ClientInfo = {
  userAgent: string | undefined
  clientAddress: string | undefined
}

/** A client log request's answer status and the lines it adds to the log */
export type ClientLogReadResult = {
  status: 204 | 400
  logLines: JsonObject[]
}

/** A JSON value as a string the way org.json's optString reads it (GWT's servlets); undefined for missing or null */
export function optString(object: JsonObject, key: string): string | undefined {
  const value = object[key]
  if (value === undefined || value === null) {
    return undefined
  }
  return typeof value === 'string' ? value : JSON.stringify(value)
}

/**
 * Builds an OpenTelemetry log line from a client's log record. The server's user agent, client address and the
 * record's timestamp replace any attributes of the same names the client sent; undefined values leave the key out.
 */
export function toLogLine(
  logRecord: JsonObject,
  { userAgent, clientAddress }: ClientInfo,
  observedAt: Date,
): JsonObject {
  const severityText = optString(logRecord, 'severityText')
    ?.trim()
    .toUpperCase()
  const severityNumber =
    severityText === undefined ? undefined : SEVERITY_NUMBERS[severityText]
  const attributes = isJsonObject(logRecord.attributes)
    ? logRecord.attributes
    : {}
  return {
    observedTimestamp: observedAt.toISOString(),
    // An unknown severity is left out, which OpenTelemetry treats as unspecified
    ...(severityNumber !== undefined && { severityText, severityNumber }),
    eventName: optString(logRecord, 'eventName'),
    body: logRecord.body,
    attributes: {
      ...attributes,
      'user_agent.original': userAgent,
      'client.address': clientAddress,
      'client.timestamp': optString(logRecord, 'timestamp'),
    },
    resource: {
      'service.name': SERVICE_NAME,
      'service.version': __SYNAPSE_WEB_CLIENT_VERSION__,
    },
  }
}

/** Writes the line to stdout, which the container ships to CloudWatch Logs */
export function writeClientLogLine(logLine: JsonObject): void {
  // oxlint-disable-next-line no-console -- stdout is the log destination
  console.log(CLIENT_LOG_PREFIX + JSON.stringify(logLine))
}

/**
 * Reads a client's log record (the JSON text of a POST to /Portal/log). 400 with no line when the text isn't a JSON
 * object or its eventName isn't in ALLOWED_EVENT_NAMES, else 204 with its log line.
 */
export function readClientLogRecord(
  text: string,
  client: ClientInfo,
  receivedAt: Date,
): ClientLogReadResult {
  let logRecord: unknown
  try {
    logRecord = JSON.parse(text)
  } catch {
    return { status: 400, logLines: [] }
  }
  if (
    !isJsonObject(logRecord) ||
    !ALLOWED_EVENT_NAMES.has(optString(logRecord, 'eventName') ?? '')
  ) {
    return { status: 400, logLines: [] }
  }
  return { status: 204, logLines: [toLogLine(logRecord, client, receivedAt)] }
}

/** The loader of a client log route: answers the CORS preflight; GET is not supported */
export function clientLogLoader({ request }: LoaderFunctionArgs): Response {
  return getMethodNotAllowedResponse(request, CLIENT_LOG_ALLOWED_METHODS)
}

/**
 * Answers a POST to a client log route: reads up to `maxBytes` of the body (413 past it), passes it to `read` with
 * the sender and the time it was received, writes the lines `read` returns to the client log, and answers its status
 * with CORS headers for any origin, since clients send logs without credentials. Any other method gets
 * {@link getMethodNotAllowedResponse}.
 */
export async function handleClientLogPost(
  { request, context }: ActionFunctionArgs<AppLoadContext>,
  maxBytes: number,
  read: (
    body: string,
    client: ClientInfo,
    receivedAt: Date,
  ) => ClientLogReadResult,
): Promise<Response> {
  if (request.method !== 'POST') {
    return getMethodNotAllowedResponse(request, CLIENT_LOG_ALLOWED_METHODS)
  }
  const client: ClientInfo = {
    userAgent: request.headers.get('User-Agent') ?? undefined,
    clientAddress: context.clientAddress,
  }
  let status: number
  try {
    const result = read(
      await readBodyWithLimit(request, maxBytes),
      client,
      new Date(),
    )
    result.logLines.forEach(writeClientLogLine)
    status = result.status
  } catch (error) {
    if (!(error instanceof RequestBodyError)) {
      throw error
    }
    status = error.status
  }
  return withCors(new Response(null, { status }), request)
}
