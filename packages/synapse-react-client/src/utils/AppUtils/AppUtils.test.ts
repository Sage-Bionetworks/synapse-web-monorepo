import { getCookieDomain } from './AppUtils'

describe('getCookieDomain', () => {
  const originalLocation = window.location

  function setHostname(hostname: string) {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: new URL(`https://${hostname}/`),
    })
  }

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: originalLocation,
    })
  })

  it.each([
    ['www.synapse.org', '.synapse.org'],
    ['staging.synapse.org', '.synapse.org'],
    ['dev.synapse.org', '.synapse.org'],
    ['accounts.synapse.org', '.synapse.org'],
    ['nf.synapse.org', '.synapse.org'],
    ['portal-dev.dev.sagebase.org', '.dev.sagebase.org'],
    ['localhost', undefined],
    ['127.0.0.1', undefined],
  ])('scopes cookies on %s to %s', (hostname, domain) => {
    setHostname(hostname)
    expect(getCookieDomain()).toBe(domain)
  })

  it.each([
    'requestlist.previews.dev.synapse.org',
    'accounts-requestlist.previews.dev.synapse.org',
  ])('keeps cookies on preview host %s host-only', hostname => {
    setHostname(hostname)
    expect(getCookieDomain()).toBeUndefined()
  })
})
