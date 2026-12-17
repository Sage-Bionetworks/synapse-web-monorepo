// @vitest-environment node
import type { ClientInfo } from './clientLog.server'
import {
  MAX_REPORTS_PER_REQUEST,
  readCspReports,
  scrubResourceUrl,
  toDomain,
  toOrigin,
  toUrlTemplate,
} from './cspReport.server'

const CLIENT: ClientInfo = {
  userAgent: 'mockUserAgent',
  clientAddress: '1.2.3.4',
}
const RECEIVED_AT = new Date('2026-01-02T03:04:05.678Z')

// report-to format: a csp-violation report followed by a non-CSP report that should be skipped
const REPORTS_JSON = JSON.stringify([
  {
    type: 'csp-violation',
    age: 10,
    url: 'https://www.synapse.org/',
    user_agent: 'ua',
    body: {
      documentURL: 'https://www.synapse.org/',
      blockedURL: 'https://evil.example/x.js',
      effectiveDirective: 'script-src-elem',
      disposition: 'enforce',
      statusCode: 200,
    },
  },
  { type: 'deprecation', age: 0, url: 'https://www.synapse.org/', body: {} },
])
// report-uri format
const CSP_REPORT_JSON = JSON.stringify({
  'csp-report': {
    'document-uri': 'https://www.synapse.org/',
    'blocked-uri': 'https://evil.example/x.js',
    'violated-directive': 'script-src-elem',
    disposition: 'enforce',
  },
})

function read(contentType: string | null, text: string) {
  return readCspReports(contentType, text, CLIENT, RECEIVED_AT)
}

describe('readCspReports', () => {
  it('reads a report-to violation, dated by its age, and skips other report types', () => {
    expect(read('application/reports+json', REPORTS_JSON)).toEqual({
      status: 204,
      logLines: [
        {
          observedTimestamp: '2026-01-02T03:04:05.678Z',
          severityText: 'WARN',
          severityNumber: 13,
          eventName: 'csp.violation',
          body: {
            documentURL: '/',
            blockedURL: 'https://evil.example/x.js',
            effectiveDirective: 'script-src-elem',
            disposition: 'enforce',
            statusCode: 200,
          },
          attributes: {
            'url.template': '/',
            'url.domain': 'www.synapse.org',
            'synapse.referrer.origin': undefined,
            'user_agent.original': 'mockUserAgent',
            'client.address': '1.2.3.4',
            'client.timestamp': '2026-01-02T03:04:05.668Z',
          },
          resource: {
            'service.name': 'synapse-web-client',
            'service.version': __SYNAPSE_WEB_CLIENT_VERSION__,
          },
        },
      ],
    })
  })

  it('skips malformed entries and clamps a future age', () => {
    // A valid report, a non-object, a report without a body, a future (negative) age
    const { status, logLines } = read(
      'application/reports+json',
      JSON.stringify([
        { type: 'csp-violation', age: 0, body: { blockedURL: 'a' } },
        'not an object',
        { type: 'csp-violation', age: 0 },
        { type: 'csp-violation', age: -60000, body: { blockedURL: 'b' } },
      ]),
    )

    expect(status).toBe(204)
    expect(logLines).toMatchObject([
      { body: { blockedURL: 'a' } },
      {
        body: { blockedURL: 'b' },
        attributes: { 'client.timestamp': RECEIVED_AT.toISOString() },
      },
    ])
  })

  it(`ignores reports past ${MAX_REPORTS_PER_REQUEST}`, () => {
    const reports = Array.from(
      { length: MAX_REPORTS_PER_REQUEST + 1 },
      (_, i) => ({
        type: 'csp-violation',
        age: 0,
        body: { blockedURL: String(i) },
      }),
    )

    const { status, logLines } = read(
      'application/reports+json',
      JSON.stringify(reports),
    )

    expect(status).toBe(204)
    expect(logLines).toHaveLength(MAX_REPORTS_PER_REQUEST)
  })

  it('reads a report-uri violation stamped when received, accepting content type parameters', () => {
    const { status, logLines } = read(
      'application/csp-report; charset=utf-8',
      CSP_REPORT_JSON,
    )

    expect(status).toBe(204)
    expect(logLines).toMatchObject([
      {
        body: { 'violated-directive': 'script-src-elem' },
        attributes: {
          'url.template': '/',
          'client.timestamp': RECEIVED_AT.toISOString(),
        },
      },
    ])
  })

  // Safari 18.5 sends a single report-to entry, not in an array, as application/csp-report, with the page URL as
  // sourceFile for inline scripts (SWC-8178)
  it('reads a single report-to entry', () => {
    const { status, logLines } = read(
      'application/csp-report',
      JSON.stringify({
        type: 'csp-violation',
        url: 'https://dev.synapse.org/Synapse:syn123',
        body: {
          documentURL: 'https://dev.synapse.org/Synapse:syn123',
          effectiveDirective: 'script-src-elem',
          blockedURL: 'https://example.com:443/test.js?token=secret',
          sourceFile: 'https://dev.synapse.org:443/Synapse:syn123',
        },
      }),
    )

    expect(status).toBe(204)
    expect(JSON.stringify(logLines)).not.toContain('syn123')
    expect(JSON.stringify(logLines)).not.toContain('secret')
    expect(logLines).toMatchObject([
      {
        eventName: 'csp.violation',
        attributes: { 'url.template': '/Synapse:{token}' },
        body: {
          blockedURL: 'https://example.com:443/test.js',
          sourceFile: 'https://dev.synapse.org:443/Synapse:{token}',
        },
      },
    ])
  })

  // A single object that isn't a CSP violation is skipped like a non-CSP entry in a report-to array
  it.each(['{}', '{"type":"deprecation","body":{}}'])(
    'skips the single non-violation %s',
    text => {
      expect(read('application/csp-report', text)).toEqual({
        status: 204,
        logLines: [],
      })
    },
  )

  // Protects a security property: tokens in the page URL must never reach the logs
  it('scrubs sensitive URLs from report-to reports', () => {
    const { logLines } = read(
      'application/reports+json',
      JSON.stringify([
        {
          type: 'csp-violation',
          age: 0,
          url: 'https://www.synapse.org/PasswordResetSignedToken:secret',
          body: {
            documentURL:
              'https://www.synapse.org/PasswordResetSignedToken:secret',
            referrer: 'https://www.synapse.org/Synapse:syn123/wiki/456',
            blockedURL:
              'https://bucket.s3.amazonaws.com/f?X-Amz-Signature=secret',
            sourceFile: 'https://www.synapse.org/a.js#secret',
          },
        },
      ]),
    )

    expect(JSON.stringify(logLines)).not.toContain('secret')
    expect(logLines).toMatchObject([
      {
        attributes: {
          'url.template': '/PasswordResetSignedToken:{token}',
          'url.domain': 'www.synapse.org',
          'synapse.referrer.origin': 'https://www.synapse.org',
        },
        body: {
          documentURL: '/PasswordResetSignedToken:{token}',
          referrer: '/Synapse:{token}',
          blockedURL: 'https://bucket.s3.amazonaws.com/f',
          sourceFile: 'https://www.synapse.org/a.js',
        },
      },
    ])
  })

  it('scrubs sensitive URLs from report-uri reports', () => {
    const { logLines } = read(
      'application/csp-report',
      JSON.stringify({
        'csp-report': {
          'document-uri':
            'https://www.synapse.org/PasswordResetSignedToken:secret',
          'blocked-uri':
            'https://bucket.s3.amazonaws.com/f?X-Amz-Signature=secret',
          // A page URL, as Safari sends for inline scripts: the route token is replaced
          'source-file':
            'https://www.synapse.org/PasswordResetSignedToken:secret',
        },
      }),
    )

    expect(JSON.stringify(logLines)).not.toContain('secret')
    expect(logLines[0].body).toEqual({
      'document-uri': '/PasswordResetSignedToken:{token}',
      'blocked-uri': 'https://bucket.s3.amazonaws.com/f',
      'source-file': 'https://www.synapse.org/PasswordResetSignedToken:{token}',
    })
  })

  it.each([
    ['an unsupported content type', 'application/json', CSP_REPORT_JSON],
    // fetch then sends a string body as text/plain
    ['no content type', null, CSP_REPORT_JSON],
    [
      'a csp-report that is not an object',
      'application/csp-report',
      '{"csp-report":1}',
    ],
    ['a body that is not JSON', 'application/reports+json', 'not json'],
    [
      'a JSON value that is not an object or array',
      'application/reports+json',
      '"report"',
    ],
    ['an empty body', 'application/csp-report', ''],
  ])('rejects %s with 400 and no lines', (_, contentType, text) => {
    expect(read(contentType, text)).toEqual({ status: 400, logLines: [] })
  })
})

describe('toUrlTemplate', () => {
  it.each([
    [
      'https://www.synapse.org/PasswordResetSignedToken:abc',
      '/PasswordResetSignedToken:{token}',
    ],
    ['https://www.synapse.org/Synapse:syn123/wiki/456', '/Synapse:{token}'],
    ['https://www.synapse.org/', '/'],
    ['https://www.synapse.org', '/'],
    ['https://www.synapse.org//Profile:1?q=a:b#c:d', '/Profile:{token}'],
    ['https://www.synapse.org/Search?q=a:b', '/Search'],
  ])('templates %s as %s', (href, template) => {
    expect(toUrlTemplate(href)).toBe(template)
  })

  it.each([
    ['a relative URL', '/Synapse:syn123'],
    ['a keyword', 'inline'],
    ['an opaque URI', 'about:blank'],
    ['a data URI', 'data:text/javascript,alert(1)'],
    ['no URL', undefined],
  ])('is undefined for %s', (_, href) => {
    expect(toUrlTemplate(href)).toBeUndefined()
  })
})

describe('toDomain and toOrigin', () => {
  it.each([
    [
      'https://www.synapse.org/Synapse:syn1',
      'www.synapse.org',
      'https://www.synapse.org',
    ],
    [
      'https://dev.synapse.org:443/x',
      'dev.synapse.org',
      'https://dev.synapse.org:443',
    ],
    ['https://user@[::1]:8443/x', '[::1]', 'https://user@[::1]:8443'],
    ['inline', undefined, undefined],
    ['about:blank', undefined, undefined],
  ])('reads %s', (href, domain, origin) => {
    expect(toDomain(href)).toBe(domain)
    expect(toOrigin(href)).toBe(origin)
  })
})

describe('scrubResourceUrl', () => {
  it.each([
    [
      'https://bucket.s3.amazonaws.com/f?X-Amz-Signature=secret',
      'https://bucket.s3.amazonaws.com/f',
    ],
    [
      'https://dev.synapse.org:443/Synapse:syn123',
      'https://dev.synapse.org:443/Synapse:{token}',
    ],
    [
      'https://www.synapse.org/Synapse:syn123#secret',
      'https://www.synapse.org/Synapse:{token}',
    ],
    [
      'https://www.synapse.org/generated/foo.js',
      'https://www.synapse.org/generated/foo.js',
    ],
    ['inline', 'inline'],
    ['', ''],
  ])('scrubs %s to %s', (url, scrubbed) => {
    expect(scrubResourceUrl(url)).toBe(scrubbed)
  })
})
