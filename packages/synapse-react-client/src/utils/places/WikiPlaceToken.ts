import { ObjectType } from '@sage-bionetworks/synapse-types'
import type {
  WikiOwnerType,
  WikiPageOrRootReference,
  WikiPageReference,
} from '@/synapse-queries/wiki/WikiPageReference'
import { getPlacePath, splitPlaceToken } from './PlaceUrl'

const WIKI_OWNER_TYPES: Record<string, WikiOwnerType> = {
  entity: ObjectType.ENTITY,
  evaluation: ObjectType.EVALUATION,
  access_requirement: ObjectType.ACCESS_REQUIREMENT,
}

function findWikiOwnerType(name: string | undefined) {
  const key = name?.toLowerCase()
  // Only the table's own keys: the token is user input, and `constructor` is a key of every object
  return key && Object.hasOwn(WIKI_OWNER_TYPES, key)
    ? WIKI_OWNER_TYPES[key]
    : undefined
}

/**
 * The wiki a `Wiki:` (or full-key `StandaloneWiki:`) token names: `<ownerId>/<ownerType>` for the owner's root page, or
 * `<ownerId>/<ownerType>/<wikiId>`. The owner type is an object type name, matched ignoring case.
 *
 * @returns `null` if the token names no wiki
 */
export function parseWikiPlaceToken(
  token: string,
): WikiPageOrRootReference | null {
  const parts = splitPlaceToken(token, '/')
  const ownerObjectType = findWikiOwnerType(parts[1])
  if (!parts[0] || !ownerObjectType || parts.length > 3) {
    return null
  }
  return {
    ownerObjectType,
    ownerObjectId: parts[0],
    wikiPageId: parts[2],
  }
}

/** The path of the `Wiki:` place that shows a wiki page. */
export function getWikiPlacePath({
  ownerObjectType,
  ownerObjectId,
  wikiPageId,
}: WikiPageOrRootReference): string {
  const token = [ownerObjectId, ownerObjectType, wikiPageId]
    .filter(Boolean)
    .join('/')
  return getPlacePath('Wiki', token)
}

/** The project whose root wiki the `Challenges:` place shows, as SynapseWebClient configured it. */
export const CHALLENGES_WIKI_OWNER_ID = 'syn1929437'

/** The root wiki the `Challenges:` place shows. */
export const CHALLENGES_WIKI: WikiPageOrRootReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: CHALLENGES_WIKI_OWNER_ID,
}

/**
 * The entity wikis that `Help:` and `StandaloneWiki:` places name by alias, as SynapseWebClient configured them
 * (`org.sagebionetworks.portal.wikis.*`).
 */
export const WIKI_ALIASES: Record<string, WikiPageReference> = {
  CreateProject: entityWiki('syn1669771', '54547'),
  ChallengeParticipationInfo: entityWiki('syn2495968', '64926'),
  Governance: entityWiki('syn2502577', '65109'),
  OpenResearchProjects: entityWiki('syn3722562', '219259'),
  ResearchCommunities: entityWiki('syn3722562', '219258'),
  FormattingGuide: entityWiki('syn2467792', '64247'),
  DigitalHealth: entityWiki('syn3722562', '499419'),
}

function entityWiki(
  ownerObjectId: string,
  wikiPageId: string,
): WikiPageReference {
  return { ownerObjectType: ObjectType.ENTITY, ownerObjectId, wikiPageId }
}

/** The wiki an alias names, matched exactly as SynapseWebClient did. */
export function findWikiAlias(alias: string): WikiPageReference | null {
  return Object.hasOwn(WIKI_ALIASES, alias) ? WIKI_ALIASES[alias] : null
}
