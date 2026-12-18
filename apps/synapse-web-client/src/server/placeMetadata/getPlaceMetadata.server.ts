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
import { memoizeByStack } from '../synapseStack.server'
import { abortAfter } from './crawlerBudget.server'
import { createCroissantJsonLdReader } from './croissantJsonLd.server'
import { getDataCatalogMetadata } from './dataCatalogMetadata.server'
import { warnDeadlineExceeded } from './deadlineWarning.server'
import { ExpiringLruCache } from './ExpiringLruCache.server'
import { getHomeMetadata } from './homeMetadata.server'
import type {
  PlaceMetadataContext,
  PlaceMetadataLoader,
} from './PlaceMetadataLoader.server'
import { getProfileMetadata } from './profileMetadata.server'
import {
  getSearchMetadata,
  getTeamSearchMetadata,
} from './searchMetadata.server'
import { getSynapseMetadata } from './synapseMetadata.server'
import { getTeamMetadata } from './teamMetadata.server'

/** How long a page waits for Synapse before it is sent with the app's defaults; the render's stream timeout is longer */
export const PLACE_METADATA_TIMEOUT_MS = 2_000
/** How long a crawler's lists may take; they're sent with what they gathered, leaving the metadata time to finish */
export const CRAWLER_CONTENT_TIMEOUT_MS = 1_500
export const CACHE_TTL_MS = 5 * 60_000
export const MAX_CACHED_PAGES = 1_000
/** The most text a page's details hold in all, which bounds a cached page's size */
export const MAX_DETAILS_LENGTH = 50_000

type PlaceMetadataSource = {
  load: PlaceMetadataLoader
  /** The metadata depends on the URL's query, not only its path */
  readsQuery?: true
}

// The places SynapseWebClient's server described (HtmlInjectionFilter, CrawlFilter). They're keyed here rather than in
// the place routes because the route table is in the browser bundle, and these loaders are server-only.
const PLACE_METADATA: Partial<Record<PlacePrefix, PlaceMetadataSource>> = {
  Home: { load: getHomeMetadata },
  Synapse: { load: getSynapseMetadata },
  Team: { load: getTeamMetadata },
  Profile: { load: getProfileMetadata },
  TeamSearch: { load: getTeamSearchMetadata },
  SearchV2: { load: getSearchMetadata, readsQuery: true },
  DataCatalog: { load: getDataCatalogMetadata },
}

async function loadWithinDeadline(
  { load }: PlaceMetadataSource,
  place: PlaceUrl,
  context: Omit<PlaceMetadataContext, 'signal' | 'crawlerSignal'>,
): Promise<PlaceMetadata | null> {
  const deadline = abortAfter(
    PLACE_METADATA_TIMEOUT_MS,
    'Place metadata timed out',
  )
  const crawlerDeadline = abortAfter(
    CRAWLER_CONTENT_TIMEOUT_MS,
    'Crawler content timed out',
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
        crawlerSignal: crawlerDeadline.signal,
      }),
      timedOut,
    ])
  } finally {
    deadline.cancel()
    crawlerDeadline.cancel()
  }
}

/** The details that fit in {@link MAX_DETAILS_LENGTH}, the last of them shortened to fit */
function capDetails(details: string[]): string[] {
  const capped: string[] = []
  let remaining = MAX_DETAILS_LENGTH
  for (const detail of details) {
    if (remaining <= 0) {
      break
    }
    capped.push(truncate(detail, remaining))
    remaining -= detail.length
  }
  return capped
}

/**
 * The metadata as the page shows it: a summary from its title and description when the place gave none. A visitor's
 * page carries only the part of the description its meta tags show; a crawler's keeps it whole.
 */
function toPageMetadata(
  metadata: PlaceMetadata | null,
  isBot: boolean,
): PlaceMetadata | null {
  if (!metadata) {
    return null
  }
  const description =
    metadata.description === undefined || isBot
      ? metadata.description
      : truncate(metadata.description, MAX_DESCRIPTION_LENGTH)
  const summary = metadata.summary ?? {
    heading: metadata.title,
    text: description,
  }
  return {
    ...metadata,
    description,
    summary: summary.details
      ? { ...summary, details: capDetails(summary.details) }
      : summary,
  }
}

/**
 * The metadata of a place's page at `url`, or `null` to send the app's defaults: the place has none, Synapse failed,
 * or it took longer than {@link PLACE_METADATA_TIMEOUT_MS}. A crawler also gets the place's links and structured
 * data, as much as {@link CRAWLER_CONTENT_TIMEOUT_MS} allows.
 */
export type GetPlaceMetadata = (
  place: PlaceUrl,
  url: URL,
  options: { isBot: boolean },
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
  const getCroissantJsonLd = createCroissantJsonLdReader({ synapse, now })
  return async (place, url, { isBot }) => {
    const source = PLACE_METADATA[place.prefix]
    if (!source) {
      return null
    }
    const cacheKey = [
      isBot ? 'crawler' : 'visitor',
      url.pathname,
      source.readsQuery ? url.search : '',
    ].join(' ')
    try {
      return await cache.getOrLoad(cacheKey, async () =>
        toPageMetadata(
          await loadWithinDeadline(source, place, {
            url,
            synapse,
            getCroissantJsonLd,
            isBot,
          }),
          isBot,
        ),
      )
    } catch {
      // A failure isn't cached, so the next request asks again
      return null
    }
  }
}

/**
 * The metadata source for pages on a stack; each stack's answers are cached apart. Anonymous, so every visitor and link
 * preview gets the same answer and no private name is cached or shared. Pages are rendered per request (their nonce
 * prevents caching them at the edge), so crawler bursts reach this server.
 */
export const getPlaceMetadataSource = memoizeByStack(stack =>
  createPlaceMetadataSource({ synapse: createServerSynapseClient(stack) }),
)
