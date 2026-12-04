import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import { HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { http, server } from '@/mocks/msw/server'
import { FeatureFlagEnum } from '@/utils/featureflag/FeatureFlags'
import {
  CLIENT_ERROR_EVENT_NAME,
  isExpectedClientError,
  LOG_SERVLET_PATH,
  MAX_CLIENT_ERRORS_PER_EVENT,
} from './clientLog'

const LOG_ENDPOINT_PATTERN = new RegExp(`/${LOG_SERVLET_PATH}$`)
const FEATURE_FLAGS_PATTERN = /\/featureflags$/

type ClientLogRecord = {
  timestamp: string
  severityText: string
  eventName: string
  body: { message: string }
  attributes: Record<string, string | number | undefined>
}

describe('logClientError', () => {
  let logClientError: typeof import('./clientLog').logClientError
  let logRecords: ClientLogRecord[]
  let logUrls: string[]
  const originalLocation = window.location

  beforeEach(async () => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL('https://www.synapse.org/'),
    })
    sessionStorage.clear()
    vi.resetModules()
    logClientError = (await import('./clientLog')).logClientError
    logRecords = []
    logUrls = []

    server.use(
      http.get(FEATURE_FLAGS_PATTERN, () => HttpResponse.json({})),
      http.post(LOG_ENDPOINT_PATTERN, async ({ request }) => {
        const requestBody: unknown = await request.json()
        logRecords.push(requestBody as ClientLogRecord)
        logUrls.push(request.url)
        return new HttpResponse(null, { status: 204 })
      }),
    )
  })

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it('posts a scrubbed and truncated error record to the Portal log endpoint', async () => {
    const message = `Failed https://www.synapse.org/Synapse:secret-token/wiki/123?signature=secret ${'x'.repeat(1100)}`
    const error = new Error(message)
    error.stack = `Error: ${message}\n at https://api.example.test/path?token=secret`

    await logClientError(error, { 'error.boundary': 'synapse' })

    expect(logRecords).toHaveLength(1)
    expect(logUrls).toEqual(['https://www.synapse.org/Portal/log'])
    expect(logRecords[0]).toMatchObject({
      severityText: 'ERROR',
      eventName: CLIENT_ERROR_EVENT_NAME,
      body: {
        message: expect.stringContaining(
          'https://www.synapse.org/Synapse:{token}',
        ),
      },
      attributes: {
        'error.boundary': 'synapse',
        'exception.type': 'Error',
        'url.domain': window.location.hostname,
      },
    })
    expect(logRecords[0].timestamp).toEqual(expect.any(String))
    expect(logRecords[0].body.message).toContain('[truncated]')
    expect(logRecords[0].attributes['exception.stacktrace']).toContain(
      'https://api.example.test/path',
    )
    expect(logRecords[0].attributes['exception.stacktrace']).not.toContain(
      'token=secret',
    )
    expect(JSON.stringify(logRecords[0])).not.toContain('signature=secret')
    expect(JSON.stringify(logRecords[0])).not.toContain('secret-token')
  })

  it.each([
    ['https://www.synapse.org/Synapse:syn123/files?x=1', '/Synapse:{token}'],
    ['https://www.synapse.org/Search', '/Search'],
  ])('records the page %s as %s', async (pageUrl, expectedTemplate) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL(pageUrl),
    })

    await logClientError(new Error('Page context'))

    expect(logRecords[0].attributes['url.template']).toBe(expectedTemplate)
  })

  it.each([
    {
      name: 'a URL with a port',
      message: 'Failed https://host.example:8443/path?token=secret',
      stack: undefined,
      kept: 'https://host.example:8443/path',
    },
    {
      name: 'an absolute URL with a fragment',
      message: 'Failed https://www.synapse.org/Profile#access_token=secret',
      stack: undefined,
      kept: 'https://www.synapse.org/Profile',
    },
    {
      name: 'a URL in the stack trace',
      message: 'Render failed',
      stack: 'Error: Render failed\n at https://cdn.example/app.js?sig=secret',
      kept: 'https://cdn.example/app.js',
    },
  ])(
    'drops the query and fragment from $name',
    async ({ message, stack, kept }) => {
      const error = new Error(message)
      error.stack = stack

      await logClientError(error)

      const serializedRecord = JSON.stringify(logRecords[0])
      expect(serializedRecord).toContain(kept)
      expect(serializedRecord).not.toContain('secret')
    },
  )

  it('drops the query and fragment from relative URLs', async () => {
    const message =
      'Request to /repo/v1/entity?access_token=secret-1#frag failed'
    const error = new Error(message)
    error.stack = `Error: ${message}\n at (/assets/index.js?v=secret-2)`

    await logClientError(error)

    const serializedRecord = JSON.stringify(logRecords[0])
    for (const secret of ['secret-1', 'secret-2']) {
      expect(serializedRecord).not.toContain(secret)
    }
    expect(logRecords[0].body.message).toBe('Request to /repo/v1/entity failed')
  })

  it('replaces emails and JWTs in the message and stack trace', async () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'
    const message = `User jane.doe+test@example.org sent Bearer ${jwt} and ${jwt}`
    const error = new Error(message)
    error.stack = `Error: ${message}`

    await logClientError(error)

    expect(logRecords[0].body.message).toBe(
      'User {email} sent {token} and {token}',
    )
    const serializedRecord = JSON.stringify(logRecords[0])
    expect(serializedRecord).not.toContain('jane.doe')
    expect(serializedRecord).not.toContain(jwt)
  })

  it('replaces URL-encoded emails', async () => {
    await logClientError(new Error('No user found for jane.doe%40example.org'))

    expect(logRecords[0].body.message).toBe('No user found for {email}')
  })

  it.each(['url=/x?code=secret', '`/x?sig=secret`', ':/x?token=secret'])(
    'drops the query from a relative URL in %s',
    async text => {
      await logClientError(new Error(`Request failed: ${text}`))

      expect(logRecords[0].body.message).not.toContain('secret')
      expect(logRecords[0].body.message).toContain('/x')
    },
  )

  it('replaces route tokens in relative URLs', async () => {
    await logClientError(
      new Error('No route matches URL "/PasswordResetSignedToken:abc"'),
    )

    expect(logRecords[0].body.message).toBe(
      'No route matches URL "/PasswordResetSignedToken:{token}"',
    )
  })

  it('reports 4xx and 5xx errors with status context', async () => {
    await logClientError(new SynapseClientError(400, 'Bad request', '/entity'))
    await logClientError(new SynapseClientError(503, 'Unavailable', '/entity'))

    expect(logRecords).toHaveLength(2)
    expect(
      logRecords.map(record => record.attributes['http.response.status_code']),
    ).toEqual([400, 503])
  })

  it('does not send logs when DISABLE_ERROR_BOUNDARY_LOGGING is true', async () => {
    server.use(
      http.get(FEATURE_FLAGS_PATTERN, () =>
        HttpResponse.json({
          [FeatureFlagEnum.DISABLE_ERROR_BOUNDARY_LOGGING]: true,
        }),
      ),
    )

    await logClientError(new Error('Logging is disabled'))

    expect(logRecords).toHaveLength(0)
  })

  it('requests the feature flags only once per page load', async () => {
    let featureFlagRequests = 0
    server.use(
      http.get(FEATURE_FLAGS_PATTERN, () => {
        featureFlagRequests++
        return HttpResponse.json({})
      }),
    )

    await logClientError(new Error('First error'))
    await logClientError(new Error('Second error'))

    expect(logRecords).toHaveLength(2)
    expect(featureFlagRequests).toBe(1)
  })

  it.each([
    'localhost',
    '127.0.0.1',
    '[::1]',
    '0.0.0.0',
    'app.localhost',
    '192.168.1.20',
    'example.org',
    'notsynapse.org',
    'synapse.org.example.com',
  ])('does not report errors from %s', async hostname => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL(`http://${hostname}/`),
    })

    await logClientError(new Error('Development error'))

    expect(logRecords).toHaveLength(0)
    expect(sessionStorage.getItem('srcClientErrorCounts')).toBeNull()
  })

  it.each([
    ['www.synapse.org', 'https://www.synapse.org/Portal/log'],
    ['dev.synapse.org', 'https://dev.synapse.org/Portal/log'],
    ['staging.synapse.org', 'https://staging.synapse.org/Portal/log'],
    ['ampals.synapse.org', 'https://www.synapse.org/Portal/log'],
  ])('reports errors from %s to %s', async (hostname, logUrl) => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL(`https://${hostname}/`),
    })

    await logClientError(new Error('Deployed error'))

    expect(logUrls).toEqual([logUrl])
    expect(logRecords[0].attributes['url.domain']).toBe(hostname)
  })

  it('deduplicates matching messages and caps reports per event', async () => {
    const reports = [
      logClientError(new Error('Repeated error')),
      logClientError(new Error('Repeated error')),
      ...Array.from({ length: MAX_CLIENT_ERRORS_PER_EVENT }, (_, index) =>
        logClientError(new Error(`Unique error ${index}`)),
      ),
    ]
    await Promise.all(reports)

    expect(logRecords).toHaveLength(MAX_CLIENT_ERRORS_PER_EVENT)
    expect(
      logRecords.filter(record => record.body.message === 'Repeated error'),
    ).toHaveLength(1)
  })

  it('does not throw when the log request fails', async () => {
    server.use(http.post(LOG_ENDPOINT_PATTERN, () => HttpResponse.error()))

    await expect(
      logClientError(new Error('Reporting failed')),
    ).resolves.toBeUndefined()
  })
})

it('provides a default mock response for client logs', async () => {
  const response = await fetch(`https://example.test/${LOG_SERVLET_PATH}`, {
    method: 'POST',
  })

  expect(response.status).toBe(204)
})

describe('isExpectedClientError', () => {
  const aggregateOnlyError = new SynapseClientError(
    403,
    'Below threshold',
    '/query',
    {
      concreteType:
        'org.sagebionetworks.repo.model.table.BelowThresholdErrorResponse',
      reason: 'Below threshold',
    } as unknown as SynapseClientError['errorResponse'],
  )

  it.each([
    {
      name: 'a 401',
      expected: true,
      error: new SynapseClientError(401, 'Unauthorized', '/entity'),
    },
    {
      name: 'a 403',
      expected: true,
      error: new SynapseClientError(403, 'Forbidden', '/entity'),
    },
    {
      name: 'an aggregate-only query result',
      expected: true,
      error: aggregateOnlyError,
    },
    {
      name: 'a 404',
      expected: false,
      error: new SynapseClientError(404, 'Not found', '/entity'),
    },
    {
      name: 'a 500',
      expected: false,
      error: new SynapseClientError(500, 'Server error', '/entity'),
    },
    {
      name: 'a non-Synapse error',
      expected: false,
      error: new Error('Render failed'),
    },
  ])('returns $expected for $name', ({ expected, error }) => {
    expect(isExpectedClientError(error)).toBe(expected)
  })
})
