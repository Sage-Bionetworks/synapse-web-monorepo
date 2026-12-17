import pLimit from 'p-limit'
import {
  fetchCroissantFile,
  fetchCroissantUrlIndex,
} from 'synapse-react-client/utils/functions/croissantMetadata'
import { getSharedPrerenderCache } from './cache'
import { createAnonymousSynapseClient } from './synapseClient'

/**
 * Synapse ID of the table containing Croissant metadata file URLs for all
 * datasets. Each row maps a dataset entity ID (and optional version) to the S3
 * URL of its Croissant (JSON-LD) metadata file.
 */
const CROISSANT_DATA_TABLE = 'syn65903895'

/** Maximum number of concurrent S3 file fetches during batch pre-loading. */
const FETCH_CONCURRENCY = 20

// ---------------------------------------------------------------------------
// URL index cache: dataset entity ID → S3 URL
// ---------------------------------------------------------------------------

/**
 * Cache for the URL index. The single key 'index' holds the entire Map.
 */
const urlIndexCache = getSharedPrerenderCache<string, Map<string, string>>(
  'croissantUrlIndex',
)

/**
 * Fetches the entire Croissant table and builds a Map of dataset → S3 URL.
 * The result is cached; concurrent calls are de-duplicated.
 */
async function loadCroissantUrlIndex(): Promise<Map<string, string>> {
  return urlIndexCache.get('index', () =>
    fetchCroissantUrlIndex(createAnonymousSynapseClient(), {
      tableId: CROISSANT_DATA_TABLE,
      fileUrlColumn: 'croissant_file_s3_object',
    }),
  )
}

// ---------------------------------------------------------------------------
// Content cache: dataset entity ID → parsed JSON-LD object
// ---------------------------------------------------------------------------

const contentCache = getSharedPrerenderCache<string, Record<string, unknown>>(
  'croissantContent',
)

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Deduplicate concurrent preload calls. */
let preloadPromise: Promise<void> | null = null

/**
 * Batch-fetches ALL Croissant metadata files into the content cache.
 *
 * Designed to be called once from the first dataset detail page loader during
 * SSG pre-rendering. Subsequent {@link fetchCroissantMetadata} calls become
 * instant cache lookups.
 *
 * Safe to call multiple times — concurrent invocations are de-duplicated and
 * a no-op is returned if the cache is already populated.
 */
export async function preloadAllCroissantMetadata(): Promise<void> {
  // If the index is still fresh and we have content cached, skip.
  if (urlIndexCache.has('index') && contentCache.size > 0) {
    return
  }

  if (preloadPromise) return preloadPromise

  preloadPromise = (async () => {
    try {
      const index = await loadCroissantUrlIndex()
      const entries = Array.from(index.entries())

      console.log(
        `Pre-fetching ${entries.length} Croissant metadata files (concurrency: ${FETCH_CONCURRENCY})...`,
      )

      const limit = pLimit(FETCH_CONCURRENCY)

      const limitedFetch = ([datasetId, s3Url]: [string, string]) =>
        limit(() =>
          fetchCroissantFile(s3Url).then(jsonLd => ({
            datasetId,
            jsonLd,
          })),
        )

      const results = await Promise.all(entries.map(limitedFetch))

      let successCount = 0
      for (const { datasetId, jsonLd } of results) {
        if (jsonLd) {
          contentCache.set(datasetId, jsonLd)
          successCount++
        }
      }

      console.log(
        `Croissant pre-fetch complete: ${successCount}/${entries.length} files loaded`,
      )
    } finally {
      preloadPromise = null
    }
  })()

  return preloadPromise
}

/**
 * Fetches the Croissant (Schema.org Dataset) JSON-LD metadata for a given
 * Synapse dataset entity.
 *
 * This function is isomorphic — it works in both Node.js (build-time
 * pre-rendering) and browser environments.
 *
 * **SSG server-side:** If {@link preloadAllCroissantMetadata} was called
 * first (recommended), this is an instant cache lookup. Otherwise it falls
 * back to fetching the URL index + individual S3 file.
 *
 * **Client-side (CSR fallback):** Fetches the URL index once (cached) then
 * the individual S3 file.
 *
 * @param entityId - The Synapse entity ID of the dataset (e.g. 'syn12345678')
 * @returns The parsed JSON-LD object, or null if not available
 */
export async function fetchCroissantMetadata(
  entityId: string,
): Promise<Record<string, unknown> | null> {
  // Fast path: content cache hit
  if (contentCache.has(entityId)) {
    return contentCache.get(entityId, async () => {
      // Fetcher is only called on cache miss — re-fetch from S3.
      const index = await loadCroissantUrlIndex()
      const s3Url = index.get(entityId)
      if (!s3Url) return {} as Record<string, unknown>
      return (
        (await fetchCroissantFile(s3Url)) ?? ({} as Record<string, unknown>)
      )
    })
  }

  // Slow path: look up S3 URL from the index, then fetch the file
  try {
    const index = await loadCroissantUrlIndex()
    const s3Url = index.get(entityId)
    if (!s3Url) return null

    const jsonLd = await fetchCroissantFile(s3Url)
    if (jsonLd) {
      contentCache.set(entityId, jsonLd)
    }
    return jsonLd
  } catch (error) {
    console.warn(
      `fetchCroissantMetadata: Error fetching Croissant metadata for ${entityId}:`,
      error instanceof Error ? error.message : error,
    )
    return null
  }
}
