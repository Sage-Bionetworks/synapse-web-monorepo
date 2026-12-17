import {
  type EntityBundle,
  EntityType,
  type SynapseClient,
} from '@sage-bionetworks/synapse-client'
import {
  getEntityArea,
  getEntityPageTitle,
} from 'synapse-react-client/components/entity/page/entityPageAreas'
import {
  convertToEntityType,
  entityTypeToFriendlyName,
} from 'synapse-react-client/utils/functions/EntityTypeUtils'
import {
  type EntityArea,
  parseSynapsePlaceToken,
} from 'synapse-react-client/utils/places/SynapsePlaceToken'
import {
  MAX_DESCRIPTION_LENGTH,
  type PlaceMetadata,
  SYNAPSE_PLATFORM_DESCRIPTION,
} from '../../placeMetadata'
import { markdownToPlainText } from './markdownToPlainText.server'
import type {
  PlaceMetadataContext,
  PlaceMetadataLoader,
} from './PlaceMetadataLoader.server'

/** The parts of an entity's bundle its page's metadata reads */
export const BUNDLE_REQUEST = { includeEntity: true, includeAnnotations: true }
// An annotation whose presence asks crawlers not to index the entity, whatever its value
const NOINDEX_ANNOTATION = 'noindex'

/** Whether the bundle's annotations ask crawlers not to index the entity */
export function hasNoindexAnnotation({ annotations }: EntityBundle): boolean {
  return Boolean(
    annotations?.annotations && NOINDEX_ANNOTATION in annotations.annotations,
  )
}

/** The entity's type, or `undefined` for a type the app doesn't know yet */
function findEntityType(concreteType: string): EntityType | undefined {
  try {
    return convertToEntityType(concreteType)
  } catch {
    return undefined
  }
}

/** The entity's type as a lower-case noun, e.g. `file`; `entity` for a type the app doesn't know yet */
function getTypeNoun(entityType: EntityType | undefined): string {
  return (
    (entityType && entityTypeToFriendlyName(entityType).toLowerCase()) ||
    'entity'
  )
}

/**
 * The tab the entity's title names, as its view names it. Any entity but a project is shown in its own tab. A project
 * names the tab its URL names, or the Wiki that the view opens on when the project has one; the Wiki tab of a project
 * without one isn't shown, so then the title names no tab.
 */
function getTitleArea(
  entityType: EntityType | undefined,
  placeArea: EntityArea | undefined,
  hasRootWiki: boolean,
): EntityArea | undefined {
  if (entityType !== EntityType.project) {
    return getEntityArea(entityType ?? EntityType.file)
  }
  const area = placeArea ?? 'wiki'
  return area === 'wiki' && !hasRootWiki ? undefined : area
}

/** A visitor's page shows only the start of a text, which its description holds; a crawler gets all of it */
function getTextOptions(isBot: boolean) {
  return { maxLength: isBot ? undefined : MAX_DESCRIPTION_LENGTH }
}

/** The root wiki page's plain text, '' when it has none, and whether the entity has one that could be read */
async function getRootWiki(
  entityId: string,
  { synapse, signal, isBot }: PlaceMetadataContext,
): Promise<{ exists: boolean; text: string }> {
  try {
    const rootPage =
      await synapse.wikiPageServicesClient.getRepoV1EntityOwnerIdWiki(
        { ownerId: entityId },
        { signal },
      )
    return {
      exists: true,
      text: markdownToPlainText(rootPage.markdown ?? '', getTextOptions(isBot)),
    }
  } catch {
    return { exists: false, text: '' }
  }
}

function getBundle(
  entityId: string,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<EntityBundle> {
  return synapse.entityBundleServicesV2Client.postRepoV1EntityIdBundle2(
    { id: entityId, entityBundleRequest: BUNDLE_REQUEST },
    { signal },
  )
}

async function getEntityMetadata(
  entityId: string,
  placeArea: EntityArea | undefined,
  context: PlaceMetadataContext,
): Promise<PlaceMetadata | null> {
  const { synapse, signal } = context
  const [bundle, rootWiki] = await Promise.all([
    getBundle(entityId, synapse, signal),
    getRootWiki(entityId, context),
  ])
  const { entity } = bundle
  if (!entity) {
    return null
  }
  const id = entity.id ?? entityId
  const name = entity.name ?? id
  const entityType = findEntityType(entity.concreteType)
  // SWC-6862: an entity without a wiki is described by what it is
  const description =
    rootWiki.text ||
    `'${name}' (Synapse ID: ${id}) is a ${getTypeNoun(entityType)} on Synapse. ${SYNAPSE_PLATFORM_DESCRIPTION}`
  const noindex = hasNoindexAnnotation(bundle)
  const metadata: PlaceMetadata = {
    title: getEntityPageTitle(
      name,
      id,
      getTitleArea(entityType, placeArea, rootWiki.exists),
    ),
    description,
    robots: noindex ? 'noindex' : undefined,
  }
  return metadata
}

/** A `Synapse:` place names an entity, titled as its view is and described by its wiki. */
export const getSynapseMetadata: PlaceMetadataLoader = (token, context) => {
  const place = parseSynapsePlaceToken(token)
  return getEntityMetadata(place.entityId, place.area, context)
}
