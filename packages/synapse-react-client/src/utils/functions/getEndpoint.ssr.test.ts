// @vitest-environment node

import {
  BackendDestinationEnum,
  getEndpoint,
  setEndpointConfigResolver,
  STACK_MAP,
} from './getEndpoint'

describe('getEndpoint - SSR', () => {
  afterEach(() => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = undefined
    setEndpointConfigResolver(undefined)
  })

  it("uses the server's override, so a server render calls the same stack as the browser", () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP.staging
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.staging.REPO,
    )
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toBe(
      STACK_MAP.staging.PORTAL,
    )
  })

  it('uses production without an override', () => {
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.production.REPO,
    )
  })

  it('asks the resolver for the stack on every call, before the override', () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP.staging
    let resolved = STACK_MAP.tst
    setEndpointConfigResolver(() => resolved)

    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.tst.REPO,
    )
    resolved = STACK_MAP.development
    expect(getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT)).toBe(
      STACK_MAP.development.PORTAL,
    )
  })

  it('falls back to the override, then production, when the resolver has no stack', () => {
    setEndpointConfigResolver(() => undefined)
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.production.REPO,
    )

    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP.staging
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.staging.REPO,
    )
  })

  it('reads the override again once the resolver is removed', () => {
    globalThis.SRC_OVERRIDE_ENDPOINT_CONFIG = STACK_MAP.staging
    setEndpointConfigResolver(() => STACK_MAP.development)
    setEndpointConfigResolver(undefined)
    expect(getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)).toBe(
      STACK_MAP.staging.REPO,
    )
  })
})
