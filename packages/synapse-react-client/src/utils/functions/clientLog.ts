import { isRouteErrorResponse } from 'react-router'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { BackendDestinationEnum, getEndpoint } from './getEndpoint'
import { getAggregateQueryError } from './getAggregateQueryError'
import { getFeatureFlags } from '@/synapse-client/SynapseClient'
import { FeatureFlagEnum, FeatureFlags } from '@/utils/featureflag/FeatureFlags'

export const CLIENT_ERROR_EVENT_NAME = 'src.error_boundary'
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

// Removes secrets and PII from error text: drops URL queries and fragments (e.g. S3 signatures, access tokens),
// replaces route tokens and JWTs with {token}, and replaces emails with {email}. Matches SWC's client log scrub,
// plus relative URLs.
function scrub(value: string): string {
  return value
    .replaceAll(/https?:\/\/[^\s'")]+/g, url => url.replace(/[?#].*/, ''))
    .replaceAll(/(\/[^\s?#'")]*)[?#][^\s'"`)<>]*/g, '$1')
    .replaceAll(
      /((?:https?:\/\/[^\s/]+|(?:^|(?<=[\s'"(])))\/[A-Za-z]+:)[^\s'")]*/g,
      '$1{token}',
    )
    .replaceAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '{email}')
    .replaceAll(/\b(Bearer\s+)?eyJ[\w-]+\.[\w-]+\.[\w-]+/g, '{token}')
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

export async function logClientError(
  error: unknown,
  attributes: LogAttributes = {},
): Promise<void> {
  if (typeof window === 'undefined') return
  const { hostname } = window.location
  // Only deployed Synapse sites (www, staging, dev and portals) report; local and other hosts don't.
  if (!(hostname === 'synapse.org' || hostname.endsWith('.synapse.org'))) {
    return
  }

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

  const logAttributes: LogAttributes = {
    ...attributes,
    'exception.type': errorRecord.name,
    'exception.message': message,
    'exception.stacktrace': stacktrace,
    'http.response.status_code': errorRecord.status,
    'url.template': getPageUrlTemplate(),
    'url.domain': window.location.hostname,
  }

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
        severityText: 'ERROR',
        eventName: CLIENT_ERROR_EVENT_NAME,
        body: { message },
        attributes: logAttributes,
      }),
    })
  } catch {
    // Logging is best-effort and must not create another application error.
  }
}

export function logRouterError(error: unknown): void {
  // Unmatched URLs (e.g. a broken link) and sign-in or access responses have their own normal UI.
  if (isRouteErrorResponse(error) && [401, 403, 404].includes(error.status)) {
    return
  }
  void logClientError(error, { 'error.boundary': ErrorBoundaryName.ROUTER })
}
