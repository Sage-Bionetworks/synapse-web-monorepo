import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import {
  type CroissantTable,
  fetchCroissantFile,
  fetchCroissantUrlIndex,
} from 'synapse-react-client/utils/functions/croissantMetadata'
import { createRefreshingValue } from '../refreshingValue.server'
import { abortAfter } from './crawlerBudget.server'
import { warnDeadlineExceeded } from './deadlineWarning.server'
import { ExpiringLruCache } from './ExpiringLruCache.server'

// SynapseWebClient's table of datasets' minimal Croissant files (WebConstants), not the portals' full files
export const SYNAPSE_CROISSANT_TABLE: CroissantTable = {
  tableId: 'syn72041138',
  fileUrlColumn: 'minimal_croissant_file_s3_object',
}
export const CROISSANT_CACHE_TTL_MS = 5 * 60_000
/** How long the shared index query may run, whichever crawler started it, before it is given up and asked again */
export const CROISSANT_INDEX_TIMEOUT_MS = 60_000
/** How long a shared Croissant file read may run, whichever crawler started it, before it is given up */
export const CROISSANT_FILE_TIMEOUT_MS = 10_000
const MAX_CACHED_FILES = 500

/** A dataset's Croissant JSON-LD, or `undefined` when the table names no file for it or the file can't be read */
export type CroissantJsonLdReader = (
  entityId: string,
) => Promise<Record<string, unknown> | undefined>

/**
 * Runs `read` with a signal that aborts after `ms`. A read the deadline cut short rejects, and is reported, so it isn't
 * taken for the answer.
 */
async function readWithinDeadline<T>(
  subject: string,
  ms: number,
  read: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const deadline = abortAfter(ms, `${subject} timed out`)
  try {
    const answer = await read(deadline.signal)
    if (deadline.signal.aborted) {
      throw deadline.signal.reason
    }
    return answer
  } catch (error) {
    if (deadline.signal.aborted) {
      warnDeadlineExceeded(subject, ms)
    }
    throw error
  } finally {
    deadline.cancel()
  }
}

/**
 * Reads datasets' Croissant JSON-LD, sharing reads among crawlers: the table's index is refreshed every few minutes
 * and served while it refreshes, and each file is cached for a few minutes. Shared reads have their own deadlines, so
 * one crawler's time running out doesn't cut short another's read; each caller bounds its own wait.
 */
export function createCroissantJsonLdReader({
  synapse,
  now,
}: {
  synapse: SynapseClient
  now: () => number
}): CroissantJsonLdReader {
  const getIndex = createRefreshingValue(
    () =>
      readWithinDeadline(
        `Croissant index ${SYNAPSE_CROISSANT_TABLE.tableId}`,
        CROISSANT_INDEX_TIMEOUT_MS,
        signal =>
          fetchCroissantUrlIndex(synapse, SYNAPSE_CROISSANT_TABLE, { signal }),
      ),
    CROISSANT_CACHE_TTL_MS,
    now,
  )
  const fileCache = new ExpiringLruCache<Record<string, unknown> | null>(
    MAX_CACHED_FILES,
    CROISSANT_CACHE_TTL_MS,
    now,
  )

  return async entityId => {
    const fileUrl = (await getIndex()).get(entityId)
    if (!fileUrl) {
      return undefined
    }
    const jsonLd = await fileCache.getOrLoad(fileUrl, () =>
      readWithinDeadline(
        `Croissant file ${fileUrl}`,
        CROISSANT_FILE_TIMEOUT_MS,
        signal => fetchCroissantFile(fileUrl, { signal }),
      ),
    )
    return jsonLd ?? undefined
  }
}
