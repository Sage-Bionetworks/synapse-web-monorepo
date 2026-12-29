import { PORTAL_FEATURE_FLAGS } from '@/utils/APIConstants'
import { BackendDestinationEnum, getEndpoint } from '@/utils/functions'
import { FeatureFlagEnum, FeatureFlags } from '@/utils/featureflag/FeatureFlags'
import { http, HttpResponse } from 'msw'

const MOCK_FEATURE_FLAGS_VALUE: FeatureFlags = Object.values(
  FeatureFlagEnum,
).reduce((prev, curr) => {
  return { ...prev, [curr]: false }
}, {} as FeatureFlags)

type FeatureFlagHandlerOptions = {
  portalOrigin?: string
  overrides?: Partial<FeatureFlags>
}

export function getFeatureFlagsOverride(options?: FeatureFlagHandlerOptions) {
  const { portalOrigin, overrides } = options ?? {
    portalOrigin: getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
    overrides: {},
  }
  return http.get(`${portalOrigin}${PORTAL_FEATURE_FLAGS}`, () => {
    return HttpResponse.json(
      { ...MOCK_FEATURE_FLAGS_VALUE, ...overrides },
      { status: 200 },
    )
  })
}
