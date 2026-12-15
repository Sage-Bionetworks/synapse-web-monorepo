import { SYNAPSE_BACKEND_PRODUCTION_URL } from '../SynapseConstants'
import {
  getEndpoint,
  BackendDestinationEnum,
  PRODUCTION_ENDPOINT_CONFIG,
  getPreviewAccountsOrigin,
  getPreviewId,
  getSynapsePortalEndpoint,
  getSynapseRepoEndpoint,
} from './getEndpoint'

const NON_PREVIEW_HOSTS = [
  '',
  'www.synapse.org',
  'synapse.org',
  'staging.synapse.org',
  'tst.synapse.org',
  'dev.synapse.org',
  'accounts.synapse.org',
  'dev.accounts.synapse.org',
  'nf.synapse.org',
  'localhost',
  '127.0.0.1',
  'previews.dev.synapse.org',
  'ab.previews.dev.synapse.org',
  'a2345678901234567.previews.dev.synapse.org',
  '1abc.previews.dev.synapse.org',
  'ab-c.previews.dev.synapse.org',
  'accounts-.previews.dev.synapse.org',
  'x.abc.previews.dev.synapse.org',
  'abc.previews.dev.synapse.org.example.com',
  'abc.previewsxdev.synapse.org',
]

describe('preview hosts', () => {
  it.each([
    ['requestlist.previews.dev.synapse.org', 'requestlist'],
    ['accounts-requestlist.previews.dev.synapse.org', 'requestlist'],
    ['abc.previews.dev.synapse.org', 'abc'],
    ['a234567890123456.previews.dev.synapse.org', 'a234567890123456'],
    ['Accounts-ABC.Previews.Dev.Synapse.Org', 'abc'],
  ])('%s belongs to preview %s', (hostname, previewId) => {
    expect(getPreviewId(hostname)).toEqual(previewId)
  })

  it.each(NON_PREVIEW_HOSTS)('%s is not a preview host', hostname => {
    expect(getPreviewId(hostname)).toBeUndefined()
  })

  it('returns the sign-in origin of a preview', () => {
    expect(getPreviewAccountsOrigin('requestlist')).toBe(
      'https://accounts-requestlist.previews.dev.synapse.org',
    )
  })

  it.each([
    'requestlist.previews.dev.synapse.org',
    'accounts-requestlist.previews.dev.synapse.org',
  ])('uses the preview web client as the portal from %s', hostname => {
    expect(getSynapsePortalEndpoint(hostname)).toBe(
      'https://requestlist.previews.dev.synapse.org/',
    )
  })

  it.each([
    'requestlist.previews.dev.synapse.org',
    'accounts-requestlist.previews.dev.synapse.org',
  ])('uses the page origin as the repo on %s', hostname => {
    expect(getSynapseRepoEndpoint(hostname)).toBe(`https://${hostname}`)
  })

  it.each(NON_PREVIEW_HOSTS)('uses the production repo on %s', hostname => {
    expect(getSynapseRepoEndpoint(hostname)).toEqual(
      SYNAPSE_BACKEND_PRODUCTION_URL,
    )
  })

  describe('without an endpoint override', () => {
    const originalLocation = window.location

    beforeEach(() => {
      // @ts-expect-error SRC_OVERRIDE_ENDPOINT_CONFIG is not declared on window
      delete window.SRC_OVERRIDE_ENDPOINT_CONFIG
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: new URL(
          'https://accounts-requestlist.previews.dev.synapse.org/',
        ),
      })
    })

    afterEach(() => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      })
    })

    it('resolves both endpoints to the preview', () => {
      expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
        'https://accounts-requestlist.previews.dev.synapse.org',
      )
      expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toBe(
        'https://requestlist.previews.dev.synapse.org/',
      )
    })
  })
})

describe('getting endpoints works', () => {
  it('returns PORTAL endpoint', () => {
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toEqual(
      PRODUCTION_ENDPOINT_CONFIG.PORTAL,
    )
  })
  it('returns REPO endpoint', () => {
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toEqual(
      PRODUCTION_ENDPOINT_CONFIG.REPO,
    )
  })

  it('returns synapse.org portal endpoint', () => {
    expect(getSynapsePortalEndpoint('nf.synapse.org')).toBe(
      'https://www.synapse.org/',
    )
    expect(getSynapsePortalEndpoint('localhost')).toBe(
      'https://www.synapse.org/',
    )
  })
  it('returns relative portal endpoint', () => {
    expect(getSynapsePortalEndpoint('www.synapse.org')).toBe('/')
    expect(getSynapsePortalEndpoint('staging.synapse.org')).toBe('/')
    expect(getSynapsePortalEndpoint('dev.synapse.org')).toBe('/')
    expect(getSynapsePortalEndpoint('127.0.0.1')).toBe('/')
  })
  it('uses custom object set in the window', () => {
    const OVERRIDE_ENDPOINT_CONFIG = {
      REPO: 'REPO_CUSTOM_ENDPOINT',
      PORTAL: 'PORTAL_CUSTOM_ENDPOINT',
    }
    // @ts-expect-error
    window.SRC_OVERRIDE_ENDPOINT_CONFIG = OVERRIDE_ENDPOINT_CONFIG
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toEqual(
      OVERRIDE_ENDPOINT_CONFIG.REPO,
    )
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toEqual(
      OVERRIDE_ENDPOINT_CONFIG.PORTAL,
    )
  })
  it('throws an error when the custom object does not have the right keys', () => {
    // @ts-expect-error
    window.SRC_OVERRIDE_ENDPOINT_CONFIG = {
      PORTALZ: 'PORTAL_ENDPOINT',
    }
    // https://jestjs.io/docs/en/expect.html#tothrowerror
    expect(() => getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toThrow()
  })
})
