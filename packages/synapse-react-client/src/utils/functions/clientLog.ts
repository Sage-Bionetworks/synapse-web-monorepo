import { isRouteErrorResponse } from 'react-router'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { BackendDestinationEnum, getEndpoint } from './getEndpoint'
import { getAggregateQueryError } from './getAggregateQueryError'
import { getFeatureFlags } from '@/synapse-client/SynapseClient'
import { FeatureFlagEnum, FeatureFlags } from '@/utils/featureflag/FeatureFlags'

export const CLIENT_ERROR_EVENT_NAME = 'src.error_boundary'
export const HTML_PREVIEW_RENDER_EVENT_NAME = 'src.html_preview.render'
export const LOG_SERVLET_PATH = 'Portal/log'
const CLIENT_ERROR_COUNTS_KEY = 'srcClientErrorCounts'
export const MAX_CLIENT_ERRORS_PER_EVENT = 25
const MAX_MESSAGE_LENGTH = 1000
const MAX_STACKTRACE_LENGTH = 8000

/** Values for the `error.boundary` log attribute, identifying which boundary caught the error. */
export const ErrorBoundaryName = {
  SYNAPSE: 'SynapseErrorBoundary',
  QUERY_WRAPPER: 'QueryWrapperErrorBoundary',
  ROUTER: 'RouterProvider',
  COHORT_FILES: 'CohortFilesErrorBoundary',
  SHOW_DOWNLOAD: 'ShowDownloadV2',
} as const

type LogAttributes = Record<string, string | number | boolean | undefined>

type ErrorRecord = {
  message: string
  stack?: string
  name?: string
  status?: number
}

const seenClientErrors = new Set<string>()
let featureFlagsPromise: Promise<FeatureFlags> | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function getErrorRecord(error: unknown): ErrorRecord {
  if (error instanceof Error) {
    return {
      message: error.message,
      stack: error.stack,
      name: error.name,
      status:
        isRecord(error) && typeof error.status === 'number'
          ? error.status
          : undefined,
    }
  }

  if (typeof error === 'string') {
    return { message: error }
  }

  if (isRecord(error)) {
    let message = 'An unknown error occurred'
    if (typeof error.statusText === 'string') {
      message = error.statusText
    } else if (typeof error.message === 'string') {
      message = error.message
    }

    return {
      message,
      stack: typeof error.stack === 'string' ? error.stack : undefined,
      name: typeof error.name === 'string' ? error.name : undefined,
      status: typeof error.status === 'number' ? error.status : undefined,
    }
  }

  return { message: 'An unknown error occurred' }
}

type ScrubRule = {
  pattern: RegExp
  replace: (match: string, ...groups: string[]) => string
}

// Applied in order to error text before it is logged. The URL rules match SWC's client log scrub.
const SCRUB_RULES: ScrubRule[] = [
  // Query strings and fragments on absolute URLs can hold S3 signatures and access tokens.
  {
    pattern: /https?:\/\/[^\s'")]+/g,
    replace: url => url.replace(/[?#].*/, ''),
  },
  // Route tokens in absolute URLs (e.g. `https://www.synapse.org/PasswordResetSignedToken:…`) can hold signed tokens
  // that include the user's email.
  {
    pattern: /(https?:\/\/[^\s/]+\/[A-Za-z]+:)[^\s'")]*/g,
    replace: (_, route) => `${route}{token}`,
  },
  // Email addresses, including URL-encoded ones (`%40` for `@`), are personal information. The lookbehind starts a
  // match only at the beginning of a run of email characters, which keeps long inputs fast.
  {
    pattern: /(?<![\w.+-])[\w.+-]+(?:@|%40)[\w-]+(\.[\w-]+)+/gi,
    replace: () => '{email}',
  },
  // JWTs, with or without a "Bearer" prefix, are credentials.
  {
    pattern: /\b(Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]+/g,
    replace: () => '{token}',
  },
]

function scrub(value: string): string {
  let scrubbed = value
  for (const { pattern, replace } of SCRUB_RULES) {
    scrubbed = scrubbed.replaceAll(pattern, replace)
  }
  return scrubbed
}

function truncate(value: string | undefined, maxLength: number) {
  if (!value || value.length <= maxLength) return value
  return `${value.slice(0, maxLength)}…[truncated]`
}

function getClientErrorCount(): number {
  if (typeof window === 'undefined') return 0

  try {
    const storedCount = window.sessionStorage.getItem(CLIENT_ERROR_COUNTS_KEY)
    if (storedCount === null) return 0

    const count = Number(storedCount)
    return Number.isFinite(count) && count >= 0 ? count : 0
  } catch {
    return 0
  }
}

function saveClientErrorCount(count: number) {
  try {
    window.sessionStorage.setItem(CLIENT_ERROR_COUNTS_KEY, String(count))
  } catch {
    // Error reporting must continue if sessionStorage is unavailable.
  }
}

function getPageUrlTemplate(): string {
  const firstPathSegment =
    window.location.pathname.split('/').find(Boolean) ?? ''
  const tokenSeparator = firstPathSegment.indexOf(':')

  return tokenSeparator === -1
    ? `/${firstPathSegment}`
    : `/${firstPathSegment.slice(0, tokenSeparator)}:{token}`
}

/** Errors with their own normal UI (aggregate-only results, sign-in and access prompts), so they aren't reported. */
export const isExpectedClientError = (e: unknown) =>
  !!getAggregateQueryError(e) ||
  (e instanceof SynapseClientError && (e.status === 401 || e.status === 403))

// Only deployed Synapse sites (www, staging, dev and portals) report; local and other hosts don't.
function isReportingHost(): boolean {
  if (typeof window === 'undefined') return false
  const { hostname } = window.location
  return hostname === 'synapse.org' || hostname.endsWith('.synapse.org')
}

type ClientLogRecord = {
  /** Must be in SWC's `LogServlet.ALLOWED_EVENT_NAMES`, or the record is rejected */
  eventName: string
  severityText: 'INFO' | 'ERROR'
  message: string
  attributes?: LogAttributes
}

/**
 * Sends one record to SWC's `/Portal/log`, adding the page's URL template and domain. Best-effort: does nothing off
 * deployed Synapse sites and never throws.
 */
export async function sendClientLog({
  eventName,
  severityText,
  message,
  attributes = {},
}: ClientLogRecord): Promise<void> {
  if (!isReportingHost()) return

  try {
    const portalEndpoint = getEndpoint(
      BackendDestinationEnum.PORTAL_ENDPOINT,
    ).replace(/\/+$/, '')
    await fetch(`${portalEndpoint}/${LOG_SERVLET_PATH}`, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        timestamp: new Date().toISOString(),
        severityText,
        eventName,
        body: { message },
        attributes: {
          ...attributes,
          'url.template': getPageUrlTemplate(),
          'url.domain': window.location.hostname,
        },
      }),
    })
  } catch {
    // Logging is best-effort and must not create another application error.
  }
}

export async function logClientError(
  error: unknown,
  attributes: LogAttributes = {},
): Promise<void> {
  if (!isReportingHost()) return

  const errorRecord = getErrorRecord(error)
  const scrubbedMessage = scrub(errorRecord.message)
  const deduplicationKey = `${CLIENT_ERROR_EVENT_NAME}|${scrubbedMessage}`
  const eventCount = getClientErrorCount()

  if (
    seenClientErrors.has(deduplicationKey) ||
    eventCount >= MAX_CLIENT_ERRORS_PER_EVENT
  ) {
    return
  }

  seenClientErrors.add(deduplicationKey)
  saveClientErrorCount(eventCount + 1)

  const flags = await (featureFlagsPromise ??= getFeatureFlags().catch(
    () => ({}) as FeatureFlags,
  ))
  if (flags[FeatureFlagEnum.DISABLE_ERROR_BOUNDARY_LOGGING] === true) return

  const message = truncate(scrubbedMessage, MAX_MESSAGE_LENGTH) ?? ''
  const stacktrace = truncate(
    errorRecord.stack ? scrub(errorRecord.stack) : undefined,
    MAX_STACKTRACE_LENGTH,
  )

  await sendClientLog({
    eventName: CLIENT_ERROR_EVENT_NAME,
    severityText: 'ERROR',
    message,
    attributes: {
      ...attributes,
      'exception.type': errorRecord.name,
      'exception.message': message,
      'exception.stacktrace': stacktrace,
      'http.response.status_code': errorRecord.status,
    },
  })
}

export function logRouterError(error: unknown): void {
  // Unmatched URLs (e.g. a broken link) and sign-in or access responses have their own normal UI.
  if (isRouteErrorResponse(error) && [401, 403, 404].includes(error.status)) {
    return
  }
  void logClientError(error, { 'error.boundary': ErrorBoundaryName.ROUTER })
}
