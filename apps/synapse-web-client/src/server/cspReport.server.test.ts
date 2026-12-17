// @vitest-environment node
import {
  scrubResourceUrl,
  toDomain,
  toOrigin,
  toUrlTemplate,
} from './cspReport.server'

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
