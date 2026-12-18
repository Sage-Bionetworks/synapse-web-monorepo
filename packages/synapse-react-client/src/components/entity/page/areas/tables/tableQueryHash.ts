import { isVersionableEntityType } from '@/utils/functions/EntityTypeUtils'
import { removeEmptyQueryParams } from '@/utils/functions/queryUtils'
import { parseSynId } from '@/utils/functions/RegularExpressions'
import {
  EntityArea,
  getSynapsePlacePath,
} from '@/utils/places/SynapsePlaceToken'
import { EntityType } from '@sage-bionetworks/synapse-client'
import { Query } from '@sage-bionetworks/synapse-types'
import { isEqual } from 'lodash-es'

/** The start of the URL hash naming the query a table's tab shows (SWC-6854) */
export const TABLE_QUERY_HASH_PREFIX = '#query/'
/** The number of rows a table shows per page */
export const TABLE_PAGE_SIZE = 25

/** The SQL that queries the version of a table shown; undefined is its current version */
export function getTableEntitySql(
  entityId: string,
  versionNumber?: number,
): string {
  return `SELECT * FROM ${entityId}${versionNumber == null ? '' : `.${versionNumber}`}`
}

/** The query a table's tab runs when the URL names none */
export function getDefaultTableQuery(
  entityId: string,
  versionNumber?: number,
): Query {
  return {
    sql: getTableEntitySql(entityId, versionNumber),
    // A view's rows carry their entity's etag, which the bulk editor sends back with its changes
    includeEntityEtag: true,
    offset: 0,
    limit: TABLE_PAGE_SIZE,
  }
}

/** Whether two queries run the same, ignoring parameters left at their defaults */
export function isSameTableQuery(a: Query, b: Query): boolean {
  return isEqual(removeEmptyQueryParams(a), removeEmptyQueryParams(b))
}

function bytesToBinaryString(bytes: Uint8Array): string {
  let binary = ''
  bytes.forEach(byte => {
    binary += String.fromCodePoint(byte)
  })
  return binary
}

/** `#query/` and the query's JSON in base64, which SynapseWebClient also reads and writes */
export function encodeTableQueryHash(query: Query): string {
  // UTF-8 first: btoa only takes Latin-1, and the JSON of ASCII queries stays identical to SynapseWebClient's token
  const json = JSON.stringify(query)
  return (
    TABLE_QUERY_HASH_PREFIX +
    btoa(bytesToBinaryString(new TextEncoder().encode(json)))
  )
}

function decodeBase64Text(token: string): string {
  const binary = atob(decodeURIComponent(token))
  const bytes = Uint8Array.from(binary, character => character.codePointAt(0)!)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    // A token SynapseWebClient wrote from Latin-1 text that isn't valid UTF-8
    return binary
  }
}

/** The query a URL hash names, or undefined if the hash names none or its token can't be read */
export function decodeTableQueryHash(hash: string): Query | undefined {
  if (!hash.startsWith(TABLE_QUERY_HASH_PREFIX)) {
    return undefined
  }
  try {
    const query: unknown = JSON.parse(
      decodeBase64Text(hash.slice(TABLE_QUERY_HASH_PREFIX.length)),
    )
    if (
      query != null &&
      typeof query === 'object' &&
      typeof (query as Query).sql === 'string'
    ) {
      return query as Query
    }
    return undefined
  } catch {
    return undefined
  }
}

/** The table or version a tab shows */
export type ShownTableEntity = {
  entityId: string
  versionNumber?: number
  /** The number of the entity's current version, when the tab shows it; a query naming that number queries the version shown */
  currentVersionNumber?: number
  entityType: EntityType
  area: EntityArea
}

/**
 * SWC-4942: the path of the entity or version a query's results are from, when it isn't the one shown, so that the page
 * shows the header, menu and version of what the query returns. Undefined when the query is of the entity shown.
 *
 * `resultsTableId` is the results' `tableId`, which Synapse writes as the query's `FROM` names it (`syn1` or `syn1.3`).
 * Its version only counts for entities whose versions the page shows. On the Datasets tab, a query without a version
 * is of the draft.
 */
export function getQueryTargetPath(
  resultsTableId: string | undefined,
  shown: ShownTableEntity,
): string | undefined {
  const queried = resultsTableId == null ? null : parseSynId(resultsTableId)
  if (queried == null) {
    return undefined
  }
  const isSameEntity =
    queried.targetId.toLowerCase() === shown.entityId.toLowerCase()
  const isVersionSupported = isVersionableEntityType(shown.entityType)
  const queriedVersion =
    !isVersionSupported ||
    (isSameEntity && queried.targetVersionNumber === shown.currentVersionNumber)
      ? undefined
      : queried.targetVersionNumber
  if (
    isSameEntity &&
    (!isVersionSupported || queriedVersion === shown.versionNumber)
  ) {
    return undefined
  }
  return getSynapsePlacePath({
    entityId: queried.targetId,
    versionNumber: queriedVersion,
    area: shown.area,
    // Not the latest stable version, which the page opens for a dataset's path without `.draft`
    isDraft: shown.area === 'datasets' && queriedVersion == null,
  })
}
