// @vitest-environment node
import { STACK_MAP } from 'synapse-react-client/utils/functions/getEndpoint'
import { getSynapseFileDownloadOrigin } from 'vite-config/contentSecurityPolicy'
import {
  getRequestSynapseStack,
  getSynapseStack,
  memoizeByStack,
  parseSynapseStackOverride,
  SYNAPSE_STACK_BY_HOSTNAME,
} from './synapseStack.server'

const PRODUCTION = {
  REPO: 'https://repo-prod.prod.sagebase.org',
  PORTAL: 'https://www.synapse.org/',
}
const OVERRIDE = {
  REPO: 'https://repo-dev.dev.sagebase.org',
  PORTAL: 'https://localhost:3002/',
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('getSynapseStack', () => {
  // GWT's StackEndpoints, host by host
  it.each([
    [
      'staging.synapse.org',
      'https://repo-staging.prod.sagebase.org',
      'https://staging.synapse.org/',
    ],
    [
      'tst.synapse.org',
      'https://repo-tst.prod.sagebase.org',
      'https://tst.synapse.org/',
    ],
    [
      'dev.synapse.org',
      'https://repo-dev.dev.sagebase.org',
      'https://dev.synapse.org/',
    ],
    ['www.synapse.org', PRODUCTION.REPO, PRODUCTION.PORTAL],
    ['synapse.org', PRODUCTION.REPO, PRODUCTION.PORTAL],
    ['adknowledgeportal.synapse.org', PRODUCTION.REPO, PRODUCTION.PORTAL],
    ['127.0.0.1', PRODUCTION.REPO, PRODUCTION.PORTAL],
    ['localhost', PRODUCTION.REPO, PRODUCTION.PORTAL],
    ['constructor', PRODUCTION.REPO, PRODUCTION.PORTAL],
  ])('calls the stack of %s', (hostname, REPO, PORTAL) => {
    expect(getSynapseStack(hostname, undefined)).toEqual({ REPO, PORTAL })
  })

  it.each(['staging.synapse.org', 'www.synapse.org', '127.0.0.1'])(
    'calls the override on %s',
    hostname => {
      expect(
        getSynapseStack(
          hostname,
          parseSynapseStackOverride({
            SYNAPSE_REPO_ENDPOINT: OVERRIDE.REPO,
            SYNAPSE_PORTAL_ENDPOINT: OVERRIDE.PORTAL,
          }),
        ),
      ).toEqual(OVERRIDE)
    },
  )

  it('gives the same object for every request to a stack, so callers can key caches by it', () => {
    expect(getSynapseStack('staging.synapse.org', undefined)).toBe(
      getSynapseStack('staging.synapse.org', undefined),
    )
    expect(getSynapseStack('example.com', undefined)).toBe(
      getSynapseStack('www.synapse.org', undefined),
    )
  })

  // The page's Content Security Policy and the file handle routes stream downloads only from a known host
  it.each(
    Object.entries({
      ...SYNAPSE_STACK_BY_HOSTNAME,
      'www.synapse.org': STACK_MAP.production,
    }),
  )('knows the file download host of the stack %s calls', (_, stack) => {
    expect(getSynapseFileDownloadOrigin(stack.REPO)).toBeDefined()
  })
})

describe('parseSynapseStackOverride', () => {
  it.each([{}, { SYNAPSE_REPO_ENDPOINT: '', SYNAPSE_PORTAL_ENDPOINT: '' }])(
    'has no override when neither variable is set: %o',
    env => {
      expect(parseSynapseStackOverride(env)).toBeUndefined()
    },
  )

  it.each([
    ['only the repository', { SYNAPSE_REPO_ENDPOINT: OVERRIDE.REPO }],
    ['only the portal', { SYNAPSE_PORTAL_ENDPOINT: OVERRIDE.PORTAL }],
    [
      'an empty portal',
      { SYNAPSE_REPO_ENDPOINT: OVERRIDE.REPO, SYNAPSE_PORTAL_ENDPOINT: '' },
    ],
    [
      'a portal without the trailing slash',
      {
        SYNAPSE_REPO_ENDPOINT: OVERRIDE.REPO,
        SYNAPSE_PORTAL_ENDPOINT: 'https://localhost:3002',
      },
    ],
    [
      'a repository that is not a URL',
      {
        SYNAPSE_REPO_ENDPOINT: 'repo-dev.dev.sagebase.org',
        SYNAPSE_PORTAL_ENDPOINT: OVERRIDE.PORTAL,
      },
    ],
  ])('refuses %s', (_, env) => {
    expect(() => parseSynapseStackOverride(env)).toThrow(
      /SYNAPSE_REPO_ENDPOINT and SYNAPSE_PORTAL_ENDPOINT/,
    )
  })
})

describe('getRequestSynapseStack', () => {
  it("calls the stack of the request URL's host", () => {
    expect(
      getRequestSynapseStack(
        new Request('https://staging.synapse.org:443/Home:0'),
      ),
    ).toBe(STACK_MAP.staging)
    expect(
      getRequestSynapseStack(new Request('https://DEV.synapse.org/Home:0')),
    ).toBe(STACK_MAP.development)
  })

  it('calls the override in the environment, as one object while it stays the same', () => {
    vi.stubEnv('SYNAPSE_REPO_ENDPOINT', OVERRIDE.REPO)
    vi.stubEnv('SYNAPSE_PORTAL_ENDPOINT', OVERRIDE.PORTAL)

    const stack = getRequestSynapseStack(
      new Request('https://staging.synapse.org/Home:0'),
    )
    expect(stack).toEqual(OVERRIDE)
    expect(
      getRequestSynapseStack(new Request('https://www.synapse.org/Home:0')),
    ).toBe(stack)
  })

  it('refuses a half-set override', () => {
    vi.stubEnv('SYNAPSE_REPO_ENDPOINT', OVERRIDE.REPO)
    expect(() =>
      getRequestSynapseStack(new Request('https://www.synapse.org/Home:0')),
    ).toThrow(/SYNAPSE_REPO_ENDPOINT and SYNAPSE_PORTAL_ENDPOINT/)
  })
})

describe('memoizeByStack', () => {
  it('creates one value per stack', () => {
    const create = vi.fn((stack: { REPO: string }) => ({ repo: stack.REPO }))
    const get = memoizeByStack(create)

    const staging = get(STACK_MAP.staging)
    expect(get(STACK_MAP.staging)).toBe(staging)
    expect(get(STACK_MAP.development)).toEqual({
      repo: STACK_MAP.development.REPO,
    })
    expect(create).toHaveBeenCalledTimes(2)
  })
})
