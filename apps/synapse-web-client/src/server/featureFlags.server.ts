import {
  AppConfigDataClient,
  BadRequestException,
  GetLatestConfigurationCommand,
  InternalServerException,
  StartConfigurationSessionCommand,
} from '@aws-sdk/client-appconfigdata'
import type { FeatureFlags } from 'synapse-react-client/utils/featureflag/FeatureFlags'
import { isJsonObject } from './json.server'
import { createRefreshingValue } from './refreshingValue.server'

/** The portal's feature flags as AppConfig stores them: `FeatureFlagEnum` keys → booleans */
export type FeatureFlagValues = Partial<FeatureFlags>

/** How long one AppConfig poll answers every caller */
export const FEATURE_FLAGS_CACHE_MS = 5 * 60 * 1000

/**
 * Bounds on each AppConfig call, so a stalled AppConfig can't hold the flags' first read; later reads are answered
 * from the last configuration while a poll runs
 */
export const APPCONFIG_REQUEST_HANDLER = {
  connectionTimeout: 1_000,
  requestTimeout: 2_000,
}

/** The portal's AppConfig application lives in us-east-1 on every stack */
export const APPCONFIG_REGION = 'us-east-1'

export type FeatureFlagsSourceOptions = {
  client: Pick<AppConfigDataClient, 'send'>
  /** Backend stack, e.g. `prod` */
  stack: string
  /** Backend stack instance, e.g. `614`; it changes every release */
  stackInstance: string
  now?: () => number
}

function parseFeatureFlags(payload: string): FeatureFlagValues {
  const parsed: unknown = JSON.parse(payload)
  if (!isJsonObject(parsed)) {
    throw new TypeError('The feature flag configuration is not a JSON object')
  }
  return parsed as FeatureFlagValues
}

/**
 * Reads the portal configuration from AWS AppConfig (application `<stack>-<instance>-portal-AppConfigApp`)
 * through one configuration session, polling at most once per {@link FEATURE_FLAGS_CACHE_MS}. When no session
 * is open (it failed to start, or AppConfig rejected its token) the next poll starts a new one.
 * @returns a reader that never rejects: it waits for the first poll, then resolves at once to the last configuration
 * read, even while a poll runs; `{}` when AppConfig fails or sends nothing before any configuration was read
 */
export function createFeatureFlagsSource({
  client,
  stack,
  stackInstance,
  now = Date.now,
}: FeatureFlagsSourceOptions): () => Promise<FeatureFlagValues> {
  const identifierPrefix = `${stack}-${stackInstance}-portal`
  let configurationToken: string | undefined

  async function startConfigurationSession() {
    try {
      const response = await client.send(
        new StartConfigurationSessionCommand({
          ApplicationIdentifier: `${identifierPrefix}-AppConfigApp`,
          EnvironmentIdentifier: `${identifierPrefix}-environment`,
          ConfigurationProfileIdentifier: `${identifierPrefix}-configurations`,
        }),
      )
      configurationToken = response.InitialConfigurationToken
    } catch {
      // No credentials or no such application: reads fall back until a later poll starts a session
      configurationToken = undefined
    }
  }

  async function getLatestConfiguration(
    lastValue: FeatureFlagValues | undefined,
  ): Promise<FeatureFlagValues> {
    // A long-lived server outlives transient start failures (e.g. credentials not yet available at boot)
    if (!configurationToken) {
      await startConfigurationSession()
    }
    if (!configurationToken) {
      return lastValue ?? {}
    }
    try {
      const response = await client.send(
        new GetLatestConfigurationCommand({
          ConfigurationToken: configurationToken,
        }),
      )
      configurationToken = response.NextPollConfigurationToken
      // AppConfig sends an empty payload when the configuration hasn't changed since the last poll
      const payload = new TextDecoder().decode(response.Configuration)
      if (payload) {
        return parseFeatureFlags(payload)
      }
    } catch (error) {
      // An expired/invalid token or an AppConfig outage: a new session may recover
      if (
        error instanceof BadRequestException ||
        error instanceof InternalServerException
      ) {
        await startConfigurationSession()
      }
    }
    return lastValue ?? {}
  }

  return createRefreshingValue(
    getLatestConfiguration,
    FEATURE_FLAGS_CACHE_MS,
    now,
  )
}

let defaultSource: (() => Promise<FeatureFlagValues>) | undefined

/**
 * The portal's feature flags for server loaders and `/Portal/featureflags`, from the AppConfig application
 * of the backend named by the `SYNAPSE_STACK` and `SYNAPSE_STACK_INSTANCE` environment variables.
 * @returns `{}` (every flag off) when those are unset or AppConfig can't be read
 */
export function getFeatureFlags(): Promise<FeatureFlagValues> {
  const stack = process.env.SYNAPSE_STACK
  const stackInstance = process.env.SYNAPSE_STACK_INSTANCE
  if (!stack || !stackInstance) {
    return Promise.resolve({})
  }
  defaultSource ??= createFeatureFlagsSource({
    client: new AppConfigDataClient({
      region: APPCONFIG_REGION,
      requestHandler: APPCONFIG_REQUEST_HANDLER,
    }),
    stack,
    stackInstance,
  })
  return defaultSource()
}
