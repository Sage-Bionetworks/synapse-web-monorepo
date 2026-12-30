import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import type { PlaceMetadata } from '../../placeMetadata'

/**
 * What a place's metadata loader may use: the page's URL, an anonymous client and the signal that ends its time to
 * answer.
 */
export type PlaceMetadataContext = {
  url: URL
  synapse: SynapseClient
  /** Ends the loader's time to answer; its answer is dropped after it */
  signal: AbortSignal
}

/** A place's metadata for its token (still URL-encoded), or `null` to leave the app's defaults. */
export type PlaceMetadataLoader = (
  token: string,
  context: PlaceMetadataContext,
) => PlaceMetadata | null | Promise<PlaceMetadata | null>
