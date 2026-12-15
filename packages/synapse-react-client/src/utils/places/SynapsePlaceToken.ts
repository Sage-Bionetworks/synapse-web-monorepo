import { findIgnoringCase, getPlacePath, splitPlaceToken } from './PlaceUrl'

/** The tabs of an entity page that a `Synapse:` place can name. */
export const ENTITY_AREAS = [
  'wiki',
  'files',
  'datasets',
  'tables',
  'challenge',
  'discussion',
  'docker',
  'metadata',
] as const

export type EntityArea = (typeof ENTITY_AREAS)[number]

/** What a `Synapse:` place token names. */
export type SynapsePlace = {
  entityId: string
  versionNumber?: number
  /** `syn123.draft`: the draft of a dataset or collection */
  isDraft: boolean
  area?: EntityArea
  /** The rest of the path after the area, e.g. a wiki page ID or a discussion thread */
  areaToken?: string
}

const VERSION_SEGMENT = 'version'
const DRAFT_SUFFIX = 'draft'

function parseVersionNumber(value: string | undefined): number | undefined {
  return value !== undefined && /^\d+$/.test(value) ? Number(value) : undefined
}

/**
 * Parses a `Synapse:` place token the way SynapseWebClient does:
 * `syn123[.<version>|.draft][/version/<version>][/<area>[/<area token>]]`. The area is matched case-insensitively,
 * trailing `,` and `.` are ignored (links copied from prose often end with one, SWC-6646), and an invalid version or
 * area is ignored.
 */
export function parseSynapsePlaceToken(token: string): SynapsePlace {
  const segments = splitPlaceToken(token.replace(/[,.]+$/, ''), '/')

  const [entityIdAndVersion, ...rest] = segments
  const [entityId, dotSuffix] = entityIdAndVersion.split('.')
  const place: SynapsePlace = {
    entityId,
    isDraft: dotSuffix === DRAFT_SUFFIX,
    versionNumber: parseVersionNumber(dotSuffix),
  }

  let next = rest.shift()
  if (next?.toLowerCase() === VERSION_SEGMENT) {
    place.versionNumber =
      parseVersionNumber(rest.shift()) ?? place.versionNumber
    next = rest.shift()
  }
  place.area = findIgnoringCase(ENTITY_AREAS, next)
  if (rest.length > 0) {
    place.areaToken = rest.join('/')
  }
  return place
}

/**
 * The path of a `Synapse:` place, the inverse of {@link parseSynapsePlaceToken}:
 * `/Synapse:syn123[.<version>|.draft][/<area>/[<area token>]]`. A version takes precedence over `isDraft`; an area
 * token without an area is dropped because the token format cannot express it.
 */
export function getSynapsePlacePath(
  place: Pick<
    SynapsePlace,
    'entityId' | 'versionNumber' | 'area' | 'areaToken'
  > &
    Partial<Pick<SynapsePlace, 'isDraft'>>,
): string {
  const { entityId, versionNumber, isDraft, area, areaToken } = place
  let suffix = ''
  if (versionNumber != null) {
    suffix = `.${versionNumber}`
  } else if (isDraft) {
    suffix = `.${DRAFT_SUFFIX}`
  }
  const areaPath = area == null ? '' : `/${area}/${areaToken ?? ''}`
  return getPlacePath('Synapse', `${entityId}${suffix}${areaPath}`)
}
