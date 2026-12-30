import type { SynapseClient } from '@sage-bionetworks/synapse-client'
import type { PlaceMetadata } from '../../placeMetadata'
import type { CroissantJsonLdReader } from './croissantJsonLd.server'

/** What a place's metadata loader may use: an anonymous client, who asks, and the signals that end its time to answer. */
export type PlaceMetadataContext = {
  url: URL
  synapse: SynapseClient
  /** Reads a dataset's Croissant JSON-LD from the metadata source's shared cache */
  getCroissantJsonLd: CroissantJsonLdReader
  /** Ends the loader's time to answer; its answer is dropped after it */
  signal: AbortSignal
  /** A crawler asks, so the page lists the pages it leads to */
  isBot: boolean
  /** Ends the time for a crawler's lists, which are sent with whatever they gathered by then */
  crawlerSignal: AbortSignal
}

/** A place's metadata for its token (still URL-encoded), or `null` to leave the app's defaults. */
export type PlaceMetadataLoader = (
  token: string,
  context: PlaceMetadataContext,
) => PlaceMetadata | null | Promise<PlaceMetadata | null>
