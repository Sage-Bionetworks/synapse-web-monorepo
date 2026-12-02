import { promiseWithRetry, RetryError } from '@sage-bionetworks/synapse-client'
import { Patch } from 'json-joy/lib/json-crdt-patch'
import {
  CompactCodecPatch,
  decode,
} from 'json-joy/lib/json-crdt-patch/codec/compact'
import pLimit from 'p-limit'

/** One entry of a `patch-urls` sync reply: the ID of a stored patch and a presigned URL to its compact encoding */
export type PatchUrlEntry = {
  id: [replicaId: number, sequenceNumber: number]
  url: string
}

/** A download URL was refused, most likely because it expired. Fresh URLs can succeed. */
export class PatchUrlExpiredError extends Error {
  constructor(url: string) {
    super(`The download URL for a patch was refused: ${url}`)
    this.name = 'PatchUrlExpiredError'
  }
}

/** A download kept failing with network errors or retryable statuses. A later attempt can succeed. */
export class PatchDownloadFailedError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'PatchDownloadFailedError'
  }
}

/** A patch is missing, or isn't the patch that was listed. Retrying won't help. */
export class PatchUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'PatchUnavailableError'
  }
}

export type DownloadPatchesOptions = {
  /** Aborting stops every download; the returned promise then rejects with the abort reason */
  signal: AbortSignal
  maxConcurrentDownloads?: number
  /** Retries of one download after a network error or a retryable status, with exponential backoff */
  retries?: number
  retryDelayMs?: number
}

// Browsers open about 6 connections per host over HTTP/1.1
const DEFAULT_MAX_CONCURRENT_DOWNLOADS = 6
const DEFAULT_RETRIES = 4
const DEFAULT_RETRY_DELAY_MS = 1000
const MAX_RETRY_DELAY_MS = 8000
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504])

/**
 * Downloads and decodes every patch listed in a `patch-urls` sync reply.
 *
 * @returns the patches in the order they were listed, which may differ from the order the downloads finish
 * @throws {PatchUrlExpiredError} if a URL is refused (403)
 * @throws {PatchDownloadFailedError} if a download keeps failing after every retry
 * @throws {PatchUnavailableError} if a patch is missing, doesn't decode, or has a different ID than listed
 */
export async function downloadPatches(
  entries: PatchUrlEntry[],
  options: DownloadPatchesOptions,
): Promise<Patch[]> {
  const {
    signal,
    maxConcurrentDownloads = DEFAULT_MAX_CONCURRENT_DOWNLOADS,
    retries = DEFAULT_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
  } = options

  signal.throwIfAborted()
  // One failure means the reply can't be applied, so the downloads still running or queued are stopped too
  const batchController = new AbortController()
  const abortBatch = () => batchController.abort(signal.reason)
  signal.addEventListener('abort', abortBatch)
  const limit = pLimit(maxConcurrentDownloads)
  const downloadInBatch = async (entry: PatchUrlEntry) => {
    batchController.signal.throwIfAborted()
    try {
      return await downloadPatch(
        entry,
        batchController.signal,
        retries,
        retryDelayMs,
      )
    } catch (error) {
      // Aborted here, not after Promise.all rejects, so the next queued download doesn't start
      limit.clearQueue()
      batchController.abort(error)
      throw error
    }
  }
  try {
    const patches = await Promise.all(
      entries.map(entry => limit(() => downloadInBatch(entry))),
    )
    signal.throwIfAborted()
    return patches
  } catch (error) {
    throw signal.aborted ? signal.reason : error
  } finally {
    signal.removeEventListener('abort', abortBatch)
  }
}

async function downloadPatch(
  entry: PatchUrlEntry,
  signal: AbortSignal,
  retries: number,
  retryDelayMs: number,
): Promise<Patch> {
  let encodedPatch: string
  try {
    encodedPatch = await promiseWithRetry(
      () => fetchPatchText(entry.url, signal),
      retries,
      retryDelayMs,
      true,
      MAX_RETRY_DELAY_MS,
    )
  } catch (error) {
    if (error instanceof RetryError) {
      throw new PatchDownloadFailedError(
        `A patch could not be downloaded after ${retries} retries: ${entry.url}`,
        { cause: error },
      )
    }
    throw error
  }
  return decodePatch(entry, encodedPatch)
}

async function fetchPatchText(url: string, signal: AbortSignal) {
  // fetch, and reading the body, reject only for network failures
  const retryOnNetworkFailure = (error: unknown): never => {
    if (signal.aborted) {
      throw error
    }
    throw new RetryError(`A patch download failed: ${url}`, error)
  }
  const response = await fetch(url, { signal }).catch(retryOnNetworkFailure)
  if (response.ok) {
    return response.text().catch(retryOnNetworkFailure)
  }
  if (response.status === 403) {
    throw new PatchUrlExpiredError(url)
  }
  if (RETRYABLE_STATUS_CODES.has(response.status)) {
    throw new RetryError(`HTTP ${response.status}: ${url}`, response.status)
  }
  throw new PatchUnavailableError(`HTTP ${response.status}: ${url}`)
}

function decodePatch(entry: PatchUrlEntry, encodedPatch: string): Patch {
  let patch: Patch
  try {
    patch = decode(JSON.parse(encodedPatch) as CompactCodecPatch)
  } catch (error) {
    throw new PatchUnavailableError(
      `A downloaded patch could not be decoded: ${entry.url}`,
      { cause: error },
    )
  }
  const id = patch.getId()
  const [replicaId, sequenceNumber] = entry.id
  if (id?.sid !== replicaId || id.time !== sequenceNumber) {
    const downloadedId = id ? `${id.sid}.${id.time}` : 'none'
    throw new PatchUnavailableError(
      `A downloaded patch has ID ${downloadedId}, but ${replicaId}.${sequenceNumber} was listed: ${entry.url}`,
    )
  }
  return patch
}
