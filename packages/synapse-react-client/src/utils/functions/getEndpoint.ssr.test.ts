// @vitest-environment node

import { BackendDestinationEnum, getEndpoint } from './getEndpoint'

const STAGING = {
  REPO: 'https://repo-staging.prod.sagebase.org',
  PORTAL: 'https://staging.synapse.org/',
}

describe('getEndpoint - SSR', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
  })

  it("uses the server's override, so a server render calls the same stack as the browser", () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STAGING
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(STAGING.REPO)
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toBe(
      STAGING.PORTAL,
    )
  })

  it('uses production without an override', () => {
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      'https://repo-prod.prod.sagebase.org',
    )
  })
})
