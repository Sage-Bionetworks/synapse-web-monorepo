import { describe, expect, it } from 'vitest'
import { getContentSecurityPolicyResponseHeaders } from './contentSecurityPolicyHeader.js'
import { parseContentSecurityPolicy as parse } from './testUtils/parseContentSecurityPolicy.js'

const POLICY = {
  allowedSources: [
    {
      source: "'self'",
      directives: ['script-src' as const],
      purpose: 'test',
      owner: 'test',
    },
  ],
  reportUrl: 'https://www.synapse.org/Portal/csp-report',
}

describe('getContentSecurityPolicyResponseHeaders', () => {
  const headers = getContentSecurityPolicyResponseHeaders(POLICY, 'abc123')
  const policy = parse(headers['Content-Security-Policy'])

  it("allows the response's own inline scripts by its nonce", () => {
    expect(policy.get('script-src')).toEqual(["'self'", "'nonce-abc123'"])
  })

  it('forbids framing', () => {
    expect(policy.get('frame-ancestors')).toEqual(["'none'"])
  })

  it('reports violations to the report URL through both reporting mechanisms', () => {
    expect(policy.get('report-uri')).toEqual([POLICY.reportUrl])
    const [group] = policy.get('report-to')!
    expect(headers['Reporting-Endpoints']).toBe(
      `${group}="${POLICY.reportUrl}"`,
    )
  })

  it('keeps shared caches from replaying the nonce to other visitors', () => {
    expect(headers['Cache-Control']).toBe('private, no-store')
  })
})
