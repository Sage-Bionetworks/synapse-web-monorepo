// @vitest-environment node
import {
  AppConfigDataClient,
  StartConfigurationSessionCommand,
} from '@aws-sdk/client-appconfigdata'
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'
import { FeatureFlagEnum } from 'synapse-react-client/utils/featureflag/FeatureFlags'
import { GET_ALLOWED_METHODS } from '../../server/cors.server'
import { NO_CACHE_CONTROL } from '../../server/securityHeaders.server'
import { action, loader } from './featureflags'

vi.mock(import('@aws-sdk/client-appconfigdata'), async importOriginal => ({
  ...(await importOriginal()),
  AppConfigDataClient: vi.fn(),
}))

const FEATURE_FLAGS_URL = 'https://www.synapse.org/Portal/featureflags'
const ALLOWED_ORIGIN = 'https://nf.synapse.org'
const FLAGS = {
  [FeatureFlagEnum.PORTAL_SEARCH_HEADER]: true,
  [FeatureFlagEnum.HOMEPAGE_CHATBOT]: false,
}

// AppConfig as the stack's portal application answers: a session, then FLAGS
const fakeAppConfig = {
  send: (command: unknown) =>
    Promise.resolve(
      command instanceof StartConfigurationSessionCommand
        ? { InitialConfigurationToken: 'initial-token' }
        : {
            Configuration: new TextEncoder().encode(JSON.stringify(FLAGS)),
            NextPollConfigurationToken: 'next-token',
          },
    ),
}

function routeArgs(request: Request) {
  return { request, params: {}, context: {} } as unknown as LoaderFunctionArgs &
    ActionFunctionArgs
}

describe('/Portal/featureflags', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('returns {} when no stack is configured', async () => {
    vi.stubEnv('SYNAPSE_STACK', '')

    const response = await loader(routeArgs(new Request(FEATURE_FLAGS_URL)))

    expect(await response.text()).toBe('{}')
  })

  describe("with the stack's AppConfig", () => {
    // The module builds its AppConfig client and flag reader once, in this block's first test; every later test here
    // reads that reader's last configuration, whatever this hook sets up
    beforeEach(() => {
      vi.stubEnv('SYNAPSE_STACK', 'prod')
      vi.stubEnv('SYNAPSE_STACK_INSTANCE', '614')
      vi.mocked(AppConfigDataClient).mockImplementation(function () {
        return fakeAppConfig as unknown as AppConfigDataClient
      })
    })

    it('returns the feature flags as uncacheable JSON', async () => {
      const response = await loader(routeArgs(new Request(FEATURE_FLAGS_URL)))

      expect(response.status).toBe(200)
      expect(await response.json()).toEqual(FLAGS)
      expect(response.headers.get('Content-Type')).toBe('application/json')
      expect(response.headers.get('Cache-Control')).toBe(NO_CACHE_CONTROL)
    })

    it.each([
      [ALLOWED_ORIGIN, ALLOWED_ORIGIN],
      ['https://example.com', '*'],
    ])(
      'lets the origin %s read the flags (Access-Control-Allow-Origin: %s)',
      async (origin, allowedOrigin) => {
        const response = await loader(
          routeArgs(
            new Request(FEATURE_FLAGS_URL, { headers: { Origin: origin } }),
          ),
        )

        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
          allowedOrigin,
        )
      },
    )
  })

  it('answers a preflight', async () => {
    const response = await loader(
      routeArgs(
        new Request(FEATURE_FLAGS_URL, {
          method: 'OPTIONS',
          headers: {
            Origin: ALLOWED_ORIGIN,
            'Access-Control-Request-Method': 'GET',
          },
        }),
      ),
    )

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      ALLOWED_ORIGIN,
    )
  })

  it.each([
    [
      'POST',
      () =>
        action(routeArgs(new Request(FEATURE_FLAGS_URL, { method: 'POST' }))),
    ],
    [
      'OPTIONS without a preflight',
      () =>
        loader(
          routeArgs(new Request(FEATURE_FLAGS_URL, { method: 'OPTIONS' })),
        ),
    ],
  ])('answers %s with 405 and the allowed methods', async (_, send) => {
    const response = await send()

    expect(response.status).toBe(405)
    expect(response.headers.get('Allow')).toBe(GET_ALLOWED_METHODS)
  })
})
