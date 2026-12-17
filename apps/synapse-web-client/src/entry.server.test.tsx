// @vitest-environment node
import type { EntryContext } from 'react-router'
import handleRequest from './entry.server'

// entry.server builds the Content Security Policy from the build's endpoints when it loads, before any hook runs
vi.hoisted(() => {
  vi.stubEnv(
    'VITE_SYNAPSE_REPO_ENDPOINT',
    'https://repo-prod.prod.sagebase.org',
  )
  vi.stubEnv('VITE_SYNAPSE_PORTAL_ENDPOINT', 'https://www.synapse.org/')
})

describe('handleRequest', () => {
  afterAll(() => {
    vi.unstubAllEnvs()
  })

  it('sends the security headers on documents', async () => {
    const response = await handleRequest(
      new Request('https://www.synapse.org/Home:0', { method: 'HEAD' }),
      200,
      new Headers(),
      {} as EntryContext,
    )

    expect(response.headers.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains; preload',
    )
    expect(response.headers.get('X-Frame-Options')).toBe('DENY')
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff')
  })
})
