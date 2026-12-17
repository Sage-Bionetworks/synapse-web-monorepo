import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import type {
  PlacePrefix,
  PlaceUrl,
} from 'synapse-react-client/utils/places/PlaceUrl'
import {
  MAX_DESCRIPTION_LENGTH,
  type PlaceMetadata,
  truncate,
} from '../../placeMetadata'
import { createServerSynapseClient } from '../synapseClient.server'
import { abortAfter } from './crawlerBudget.server'
import { warnDeadlineExceeded } from './deadlineWarning.server'
import { ExpiringLruCache } from './ExpiringLruCache.server'
import type {
  PlaceMetadataContext,
  PlaceMetadataLoader,
} from './PlaceMetadataLoader.server'
import { getProfileMetadata } from './profileMetadata.server'
import { getTeamMetadata } from './teamMetadata.server'

/** How long a page waits for Synapse before it is sent with the app's defaults; the render's stream timeout is longer */
export const PLACE_METADATA_TIMEOUT_MS = 2_000
export const CACHE_TTL_MS = 5 * 60_000
export const MAX_CACHED_PAGES = 1_000

type PlaceMetadataSource = {
  load: PlaceMetadataLoader
}

// The places SynapseWebClient's server described (HtmlInjectionFilter, CrawlFilter). They're keyed here rather than in
// the place routes because the route table is in the browser bundle, and these loaders are server-only.
const PLACE_METADATA: Partial<Record<PlacePrefix, PlaceMetadataSource>> = {
  Team: { load: getTeamMetadata },
  Profile: { load: getProfileMetadata },
}

async function loadWithinDeadline(
  { load }: PlaceMetadataSource,
  place: PlaceUrl,
  context: Omit<PlaceMetadataContext, 'signal'>,
): Promise<PlaceMetadata | null> {
  const deadline = abortAfter(
    PLACE_METADATA_TIMEOUT_MS,
    'Place metadata timed out',
  )
  const { promise: timedOut, reject } = Promise.withResolvers<never>()
  // Aborting also cancels the loader's requests, so a slow Synapse call doesn't outlive the page
  deadline.signal.addEventListener('abort', () => {
    warnDeadlineExceeded(
      `Metadata of ${place.prefix}:${place.token}`,
      PLACE_METADATA_TIMEOUT_MS,
    )
    reject(deadline.signal.reason)
  })
  try {
    return await Promise.race([
      load(place.token, {
        ...context,
        signal: deadline.signal,
      }),
      timedOut,
    ])
  } finally {
    deadline.cancel()
  }
}

/**
 * The metadata as the page shows it: a summary from its title and description when the place gave none. The page
 * carries only the part of the description its meta tags show.
 */
function toPageMetadata(metadata: PlaceMetadata | null): PlaceMetadata | null {
  if (!metadata) {
    return null
  }
  const description =
    metadata.description === undefined
      ? metadata.description
      : truncate(metadata.description, MAX_DESCRIPTION_LENGTH)
  const summary = metadata.summary ?? {
    heading: metadata.title,
    text: description,
  }
  return { ...metadata, description, summary }
}

/**
 * The metadata of a place's page at `url`, or `null` to send the app's defaults: the place has none, Synapse failed,
 * or it took longer than {@link PLACE_METADATA_TIMEOUT_MS}.
 */
export type GetPlaceMetadata = (
  place: PlaceUrl,
  url: URL,
) => Promise<PlaceMetadata | null>

/**
 * Reads places' metadata from Synapse with `synapse`, caching each page's answer for {@link CACHE_TTL_MS} by `now`.
 * Requests for a page while it loads share the load.
 */
export function createPlaceMetadataSource({
  synapse,
  now = Date.now,
}: {
  synapse: SynapseClient
  now?: () => number
}): GetPlaceMetadata {
  const cache = new ExpiringLruCache<PlaceMetadata | null>(
    MAX_CACHED_PAGES,
    CACHE_TTL_MS,
    now,
  )
  return async (place, url) => {
    const source = PLACE_METADATA[place.prefix]
    if (!source) {
      return null
    }
    const cacheKey = url.pathname
    try {
      return await cache.getOrLoad(cacheKey, async () =>
        toPageMetadata(
          await loadWithinDeadline(source, place, {
            url,
            synapse,
          }),
        ),
      )
    } catch {
      // A failure isn't cached, so the next request asks again
      return null
    }
  }
}

// Anonymous, so every visitor and link preview gets the same answer and no private name is cached or shared. Pages are
// rendered per request (their nonce prevents caching them at the edge), so crawler bursts reach this server.
export const getPlaceMetadata = createPlaceMetadataSource({
  synapse: createServerSynapseClient(),
})
