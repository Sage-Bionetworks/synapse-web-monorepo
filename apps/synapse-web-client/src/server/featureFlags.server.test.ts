// @vitest-environment node
import {
  AppConfigDataClient,
  BadRequestException,
  GetLatestConfigurationCommand,
  type GetLatestConfigurationCommandInput,
  InternalServerException,
  StartConfigurationSessionCommand,
  type StartConfigurationSessionCommandInput,
  type StartConfigurationSessionCommandOutput,
} from '@aws-sdk/client-appconfigdata'
import {
  APPCONFIG_REGION,
  APPCONFIG_REQUEST_HANDLER,
  createFeatureFlagsSource,
  FEATURE_FLAGS_CACHE_MS,
  getFeatureFlags,
} from './featureFlags.server'

vi.mock(import('@aws-sdk/client-appconfigdata'), async importOriginal => ({
  ...(await importOriginal()),
  AppConfigDataClient: vi.fn(),
}))

// The SDK wraps the payload bytes in a Uint8Array subclass; the source only reads the bytes
type LatestConfiguration = {
  Configuration?: Uint8Array
  NextPollConfigurationToken?: string
}

function configuration(
  payload: string,
  nextToken = 'next-token',
): LatestConfiguration {
  return {
    Configuration: new TextEncoder().encode(payload),
    NextPollConfigurationToken: nextToken,
  }
}

function createFakeClient() {
  const startSession = vi.fn<
    (
      input: StartConfigurationSessionCommandInput,
    ) => Promise<
      Pick<StartConfigurationSessionCommandOutput, 'InitialConfigurationToken'>
    >
  >(() => Promise.resolve({ InitialConfigurationToken: 'initial-token' }))
  const getLatest =
    vi.fn<
      (
        input: GetLatestConfigurationCommandInput,
      ) => Promise<LatestConfiguration>
    >()
  const client = {
    send: (
      command: StartConfigurationSessionCommand | GetLatestConfigurationCommand,
    ) =>
      command instanceof StartConfigurationSessionCommand
        ? startSession(command.input)
        : getLatest(command.input),
  }
  return { client: client as never, startSession, getLatest }
}

function setup() {
  let time = 0
  const { client, startSession, getLatest } = createFakeClient()
  const read = createFeatureFlagsSource({
    client,
    stack: 'prod',
    stackInstance: '614',
    now: () => time,
  })
  return {
    read,
    startSession,
    getLatest,
    advance: (ms: number) => {
      time += ms
    },
  }
}

describe('createFeatureFlagsSource', () => {
  it("reads the configuration from the stack instance's portal AppConfig application", async () => {
    const { read, startSession, getLatest } = setup()
    getLatest.mockResolvedValue(configuration('{"FLAG_A":true}'))

    await expect(read()).resolves.toEqual({ FLAG_A: true })
    expect(startSession).toHaveBeenCalledWith({
      ApplicationIdentifier: 'prod-614-portal-AppConfigApp',
      EnvironmentIdentifier: 'prod-614-portal-environment',
      ConfigurationProfileIdentifier: 'prod-614-portal-configurations',
    })
    expect(getLatest).toHaveBeenCalledWith({
      ConfigurationToken: 'initial-token',
    })
  })

  it('answers from one poll for five minutes, then from the last one while polling with the next token', async () => {
    const { read, getLatest, advance, startSession } = setup()
    getLatest
      .mockResolvedValueOnce(configuration('{"FLAG_A":true}', 'second-token'))
      .mockResolvedValueOnce(configuration('{"FLAG_A":false}', 'third-token'))

    await expect(Promise.all([read(), read()])).resolves.toEqual([
      { FLAG_A: true },
      { FLAG_A: true },
    ])
    advance(FEATURE_FLAGS_CACHE_MS - 1)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
    expect(getLatest).toHaveBeenCalledTimes(1)

    advance(1)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
    expect(getLatest).toHaveBeenLastCalledWith({
      ConfigurationToken: 'second-token',
    })
    await vi.waitFor(async () =>
      expect(await read()).toEqual({ FLAG_A: false }),
    )
    expect(startSession).toHaveBeenCalledTimes(1)
  })

  it('answers from the last configuration at once while a poll is stalled', async () => {
    const { read, getLatest, advance } = setup()
    getLatest
      .mockResolvedValueOnce(configuration('{"FLAG_A":true}'))
      .mockReturnValueOnce(Promise.withResolvers<LatestConfiguration>().promise)

    await read()
    advance(FEATURE_FLAGS_CACHE_MS)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
    advance(FEATURE_FLAGS_CACHE_MS)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
    // A second poll doesn't start while the stalled one runs
    expect(getLatest).toHaveBeenCalledTimes(2)
  })

  it('keeps the last configuration when AppConfig sends an empty payload', async () => {
    const { read, getLatest, advance } = setup()
    getLatest
      .mockResolvedValueOnce(configuration('{"FLAG_A":true}'))
      .mockResolvedValueOnce({ NextPollConfigurationToken: 'next-token' })
      .mockResolvedValueOnce(configuration('', 'next-token'))

    await read()
    advance(FEATURE_FLAGS_CACHE_MS)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
    advance(FEATURE_FLAGS_CACHE_MS)
    await expect(read()).resolves.toEqual({ FLAG_A: true })
  })

  it('is {} when the first payload is empty', async () => {
    const { read, getLatest } = setup()
    getLatest.mockResolvedValue({ NextPollConfigurationToken: 'next-token' })

    await expect(read()).resolves.toEqual({})
  })

  it.each([
    [
      'BadRequestException',
      () =>
        new BadRequestException({ message: 'Token is invalid', $metadata: {} }),
    ],
    [
      'InternalServerException',
      () => new InternalServerException({ message: 'Outage', $metadata: {} }),
    ],
  ])(
    'keeps the last configuration and starts a new session after a %s',
    async (_, createError) => {
      const { read, getLatest, startSession, advance } = setup()
      getLatest
        .mockResolvedValueOnce(configuration('{"FLAG_A":true}'))
        .mockRejectedValueOnce(createError())
        .mockResolvedValueOnce(configuration('{"FLAG_A":false}'))

      await read()
      startSession.mockResolvedValueOnce({
        InitialConfigurationToken: 'new-session-token',
      })
      advance(FEATURE_FLAGS_CACHE_MS)
      await expect(read()).resolves.toEqual({ FLAG_A: true })
      await vi.waitFor(() => expect(startSession).toHaveBeenCalledTimes(2))

      advance(FEATURE_FLAGS_CACHE_MS)
      await vi.waitFor(async () =>
        expect(await read()).toEqual({ FLAG_A: false }),
      )
      expect(getLatest).toHaveBeenLastCalledWith({
        ConfigurationToken: 'new-session-token',
      })
    },
  )

  it.each([
    ['a network error', () => Promise.reject(new Error('socket hang up'))],
    [
      'a payload that is not JSON',
      () => Promise.resolve(configuration('not json')),
    ],
    [
      'a payload that is not an object',
      () => Promise.resolve(configuration('["FLAG_A"]')),
    ],
  ])(
    'keeps the last configuration, and the session, after %s',
    async (_, failingPoll) => {
      const { read, getLatest, startSession, advance } = setup()
      getLatest
        .mockResolvedValueOnce(configuration('{"FLAG_A":true}'))
        .mockImplementationOnce(failingPoll)

      await read()
      advance(FEATURE_FLAGS_CACHE_MS)
      await expect(read()).resolves.toEqual({ FLAG_A: true })
      expect(getLatest).toHaveBeenCalledTimes(2)
      expect(startSession).toHaveBeenCalledTimes(1)
    },
  )

  it('is {} before any configuration was read', async () => {
    const { read, getLatest } = setup()
    getLatest.mockRejectedValue(new Error('socket hang up'))

    await expect(read()).resolves.toEqual({})
  })

  it('is {} without polling while no session can start, and retries the start every five minutes in the background', async () => {
    const { read, getLatest, startSession, advance } = setup()
    startSession.mockRejectedValueOnce(
      Object.assign(
        new Error('Could not load credentials from any providers'),
        { name: 'CredentialsProviderError' },
      ),
    )
    getLatest.mockResolvedValue(configuration('{"FLAG_A":true}'))

    await expect(read()).resolves.toEqual({})
    advance(FEATURE_FLAGS_CACHE_MS - 1)
    await expect(read()).resolves.toEqual({})
    expect(getLatest).not.toHaveBeenCalled()
    expect(startSession).toHaveBeenCalledTimes(1)

    advance(1)
    // The retry runs while the caller is answered from the last poll
    await expect(read()).resolves.toEqual({})
    expect(startSession).toHaveBeenCalledTimes(2)
    await vi.waitFor(() => expect(read()).resolves.toEqual({ FLAG_A: true }))
    expect(getLatest).toHaveBeenCalledWith({
      ConfigurationToken: 'initial-token',
    })
  })
})

describe('getFeatureFlags', () => {
  beforeEach(() => {
    vi.mocked(AppConfigDataClient).mockReset()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it.each([
    ['neither', '', ''],
    ['only SYNAPSE_STACK', 'prod', ''],
    ['only SYNAPSE_STACK_INSTANCE', '', '614'],
  ])(
    'is {} without calling AWS when %s of the stack variables is set',
    async (_, stack, stackInstance) => {
      vi.stubEnv('SYNAPSE_STACK', stack)
      vi.stubEnv('SYNAPSE_STACK_INSTANCE', stackInstance)

      await expect(getFeatureFlags()).resolves.toEqual({})
      expect(AppConfigDataClient).not.toHaveBeenCalled()
    },
  )

  it("reads the AppConfig application of the environment's stack instance", async () => {
    vi.stubEnv('SYNAPSE_STACK', 'prod')
    vi.stubEnv('SYNAPSE_STACK_INSTANCE', '614')
    const { client, startSession, getLatest } = createFakeClient()
    getLatest.mockResolvedValue(configuration('{"FLAG_A":true}'))
    vi.mocked(AppConfigDataClient).mockImplementation(function () {
      return client
    })

    await expect(getFeatureFlags()).resolves.toEqual({ FLAG_A: true })
    expect(AppConfigDataClient).toHaveBeenCalledWith({
      region: APPCONFIG_REGION,
      requestHandler: APPCONFIG_REQUEST_HANDLER,
    })
    expect(APPCONFIG_REQUEST_HANDLER.requestTimeout).toBeGreaterThan(0)
    expect(startSession).toHaveBeenCalledWith(
      expect.objectContaining({
        ApplicationIdentifier: 'prod-614-portal-AppConfigApp',
      }),
    )
  })
})
