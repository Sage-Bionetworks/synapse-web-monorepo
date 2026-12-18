import {
  DatasetConcreteTypeEnum,
  type EntityBundle,
  EntityChildrenRequestIncludeTypesEnum,
  ProjectConcreteTypeEnum,
  type SynapseClient,
} from '@sage-bionetworks/synapse-client'
import { getPlacePath } from 'synapse-react-client/utils/places/PlaceUrl'
import { getDiscussionToken } from 'synapse-react-client/utils/places/DiscussionPlaceToken'
import { getSynapsePlacePath } from 'synapse-react-client/utils/places/SynapsePlaceToken'
import type { PlaceSummaryLink } from '../../placeMetadata'
import { collectWithinBudget, withinBudget } from './crawlerBudget.server'
import type { PlaceMetadataContext } from './PlaceMetadataLoader.server'
import { getCreatorLinks } from './profileMetadata.server'

// SynapseWebClient read a project's threads 20 at a time until none were left; this caps a busy forum's pages
export const THREAD_PAGE_SIZE = 20
export const MAX_THREAD_PAGES = 10
// SynapseWebClient listed the first 5 pages of an entity's children
export const MAX_CHILD_PAGES = 5
// Every child type except links, as SynapseWebClient listed them
const CHILD_TYPES = Object.values(EntityChildrenRequestIncludeTypesEnum).filter(
  type => type !== EntityChildrenRequestIncludeTypesEnum.link,
)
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

/** What a crawler learns about an entity beyond its description */
export type EntityCrawlerContent = {
  /** The name of the version a crawler indexes, when it was read in time */
  heading?: string
  /** Whether the indexed version asks crawlers not to index it, when it was read in time */
  noindex?: boolean
  details: string[]
  links: PlaceSummaryLink[]
  jsonLd?: Record<string, unknown>
}

/** A dataset's latest stable version, which a crawler indexes rather than its draft; other entities as they are */
async function getIndexedBundle(
  bundle: EntityBundle,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<EntityBundle> {
  const entity = bundle.entity
  if (
    entity?.concreteType !==
      DatasetConcreteTypeEnum.org_sagebionetworks_repo_model_table_Dataset ||
    !entity.id
  ) {
    return bundle
  }
  const { results } =
    await synapse.entityServicesClient.getRepoV1EntityIdVersion(
      { id: entity.id, offset: 0, limit: 1 },
      { signal },
    )
  const versionNumber = results?.[0]?.versionNumber
  return versionNumber === undefined
    ? bundle
    : synapse.entityBundleServicesV2Client.postRepoV1EntityIdVersionVersionNumberBundle2(
        { id: entity.id, versionNumber, entityBundleRequest: BUNDLE_REQUEST },
        { signal },
      )
}

/** Links to a project's forum threads, as many pages as the crawler's time allows */
function getThreadLinks(
  projectId: string,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<PlaceSummaryLink[]> {
  return collectWithinBudget(signal, async links => {
    const { id: forumId } =
      await synapse.discussionServicesClient.getRepoV1ProjectProjectIdForum(
        { projectId },
        { signal },
      )
    if (!forumId) {
      return
    }
    for (let page = 0; page < MAX_THREAD_PAGES; page++) {
      const threads =
        (
          await synapse.discussionServicesClient.getRepoV1ForumForumIdThreads(
            {
              forumId,
              limit: THREAD_PAGE_SIZE,
              offset: page * THREAD_PAGE_SIZE,
              sort: 'PINNED_AND_LAST_ACTIVITY',
              ascending: false,
              filter: 'EXCLUDE_DELETED',
            },
            { signal },
          )
        ).results ?? []
      if (threads.length === 0) {
        return
      }
      for (const thread of threads) {
        if (thread.id) {
          links.push({
            href: getSynapsePlacePath({
              entityId: projectId,
              area: 'discussion',
              areaToken: getDiscussionToken({ threadId: thread.id }),
            }),
            label: thread.title ?? thread.id,
          })
        }
      }
    }
  })
}

/** Links to an entity's children, up to {@link MAX_CHILD_PAGES} pages */
function getChildLinks(
  parentId: string,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<PlaceSummaryLink[]> {
  return collectWithinBudget(signal, async links => {
    let nextPageToken: string | undefined
    for (let page = 0; page < MAX_CHILD_PAGES; page++) {
      const response =
        await synapse.entityServicesClient.postRepoV1EntityChildren(
          {
            entityChildrenRequest: {
              parentId,
              includeTypes: CHILD_TYPES,
              nextPageToken,
            },
          },
          { signal },
        )
      for (const child of response.page ?? []) {
        if (child.id) {
          links.push({
            href: getPlacePath('Synapse', child.id),
            label: child.name ?? child.id,
          })
        }
      }
      nextPageToken = response.nextPageToken
      if (!nextPageToken) {
        return
      }
    }
  })
}

const NO_BUNDLE_CONTENT: EntityCrawlerContent = { details: [], links: [] }

/** The indexed version's name, ID, description, annotations and indexing rule, who created it, and its project's threads */
async function getBundleContent(
  bundle: EntityBundle,
  synapse: SynapseClient,
  signal: AbortSignal,
): Promise<EntityCrawlerContent> {
  const indexedBundle = await withinBudget(
    signal,
    () => getIndexedBundle(bundle, synapse, signal),
    bundle,
  )
  const { entity, annotations } = indexedBundle
  if (!entity?.id) {
    return NO_BUNDLE_CONTENT
  }
  const [creatorLinks, threadLinks] = await Promise.all([
    getCreatorLinks(entity.createdBy, synapse, signal),
    entity.concreteType ===
    ProjectConcreteTypeEnum.org_sagebionetworks_repo_model_Project
      ? getThreadLinks(entity.id, synapse, signal)
      : [],
  ])
  const annotationLines = Object.entries(annotations?.annotations ?? {}).map(
    ([key, { value }]) => `${key}: ${value.join(' ')}`,
  )
  return {
    heading: entity.name,
    noindex: hasNoindexAnnotation(indexedBundle),
    details: [
      entity.id,
      ...(entity.description ? [entity.description] : []),
      ...annotationLines,
    ],
    links: [...creatorLinks, ...threadLinks],
  }
}

/**
 * What a crawler gets about an entity, as SynapseWebClient gave it: the indexed version's facts, links to its creator,
 * its project's threads and its children, and a dataset's Croissant JSON-LD. Each part has until the crawler's time
 * ends; the parts that don't need the entity start before it arrives.
 */
export async function getEntityCrawlerContent(
  entityId: string,
  bundle: Promise<EntityBundle>,
  { synapse, crawlerSignal, getCroissantJsonLd }: PlaceMetadataContext,
): Promise<EntityCrawlerContent> {
  const [bundleContent, childLinks, jsonLd] = await Promise.all([
    withinBudget(
      crawlerSignal,
      async () => getBundleContent(await bundle, synapse, crawlerSignal),
      NO_BUNDLE_CONTENT,
    ),
    getChildLinks(entityId, synapse, crawlerSignal),
    withinBudget(crawlerSignal, () => getCroissantJsonLd(entityId), undefined),
  ])
  return {
    ...bundleContent,
    links: [...bundleContent.links, ...childLinks],
    jsonLd,
  }
}
