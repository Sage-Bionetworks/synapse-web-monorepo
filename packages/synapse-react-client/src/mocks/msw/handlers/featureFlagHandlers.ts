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
  return http.get(`${portalOrigin}/Portal/featureflags`, () => {
    return HttpResponse.json(
      { ...MOCK_FEATURE_FLAGS_VALUE, ...overrides },
      { status: 200 },
    )
  })
}

/** A feature flags handler with CURATION_TASK_EXECUTORS set to `show`, so ACT's executor features show or hide. */
export function getCurationTaskExecutorsFlagOverride(
  show: boolean,
  portalOrigin = getEndpoint(BackendDestinationEnum.PORTAL_ENDPOINT),
) {
  return getFeatureFlagsOverride({
    portalOrigin,
    overrides: { [FeatureFlagEnum.CURATION_TASK_EXECUTORS]: show },
  })
}
