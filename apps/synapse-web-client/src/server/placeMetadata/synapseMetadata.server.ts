import {
  type DiscussionThreadBundle,
  type EntityBundle,
  EntityType,
  type MessageURL,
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
import { parseDiscussionToken } from 'synapse-react-client/utils/places/DiscussionPlaceToken'
import {
  type EntityArea,
  parseSynapsePlaceToken,
} from 'synapse-react-client/utils/places/SynapsePlaceToken'
import {
  MAX_DESCRIPTION_LENGTH,
  type PlaceMetadata,
  SYNAPSE_PLATFORM_DESCRIPTION,
} from '../../placeMetadata'
import { mapWithinBudget, withinBudget } from './crawlerBudget.server'
import {
  BUNDLE_REQUEST,
  getEntityCrawlerContent,
  hasNoindexAnnotation,
} from './entityCrawlerContent.server'
import { markdownToPlainText } from './markdownToPlainText.server'
import type {
  PlaceMetadataContext,
  PlaceMetadataLoader,
} from './PlaceMetadataLoader.server'
import { getCreatorLinks } from './profileMetadata.server'

// SynapseWebClient gave crawlers a thread's first 100 replies
export const CRAWLER_REPLY_COUNT = 100
/** The most text a crawler gets of each reply */
export const MAX_REPLY_TEXT_LENGTH = 2_000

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
  const { synapse, signal, isBot } = context
  const bundleRequest = getBundle(entityId, synapse, signal)
  const [bundle, rootWiki, crawlerContent] = await Promise.all([
    bundleRequest,
    getRootWiki(entityId, context),
    isBot
      ? getEntityCrawlerContent(entityId, bundleRequest, context)
      : undefined,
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
  // A crawler indexes a dataset's latest stable version, so its heading and indexing rule are that version's; the
  // page's title stays the draft's, as the view's is
  const noindex = crawlerContent?.noindex ?? hasNoindexAnnotation(bundle)
  const metadata: PlaceMetadata = {
    title: getEntityPageTitle(
      name,
      id,
      getTitleArea(entityType, placeArea, rootWiki.exists),
    ),
    description,
    robots: noindex ? 'noindex' : undefined,
  }
  return crawlerContent
    ? {
        ...metadata,
        jsonLd: crawlerContent.jsonLd,
        summary: {
          heading: crawlerContent.heading ?? name,
          text: description,
          details: crawlerContent.details,
          links: crawlerContent.links,
        },
      }
    : metadata
}

/** A forum message as plain text of at most `maxLength` characters, or undefined when it can't be read */
async function readMessage(
  getMessageUrl: () => Promise<MessageURL>,
  signal: AbortSignal,
  maxLength: number | undefined,
): Promise<string | undefined> {
  try {
    const { messageUrl } = await getMessageUrl()
    if (!messageUrl) {
      return undefined
    }
    // The message is stored gzipped with its Content-Encoding, which fetch decodes
    const response = await fetch(messageUrl, { signal })
    return response.ok
      ? markdownToPlainText(await response.text(), { maxLength }) || undefined
      : undefined
  } catch {
    return undefined
  }
}

/** What a crawler gets about a thread: a link to its author and its newest replies' text */
async function getThreadCrawlerContent(
  thread: DiscussionThreadBundle,
  { synapse, crawlerSignal: signal }: PlaceMetadataContext,
) {
  const [authorLinks, replies] = await Promise.all([
    getCreatorLinks(thread.createdBy, synapse, signal),
    withinBudget(
      signal,
      async () =>
        (
          await synapse.discussionServicesClient.getRepoV1ThreadThreadIdReplies(
            {
              threadId: thread.id ?? '',
              limit: CRAWLER_REPLY_COUNT,
              offset: 0,
              sort: 'CREATED_ON',
              // Newest first, as SynapseWebClient listed them
              ascending: false,
              filter: 'EXCLUDE_DELETED',
            },
            { signal },
          )
        ).results ?? [],
      [],
    ),
  ])
  const replyTexts = await mapWithinBudget(signal, replies, ({ messageKey }) =>
    messageKey
      ? readMessage(
          () =>
            synapse.discussionServicesClient.getRepoV1ReplyMessageUrl(
              { messageKey },
              { signal },
            ),
          signal,
          MAX_REPLY_TEXT_LENGTH,
        )
      : Promise.resolve(undefined),
  )
  return { details: replyTexts, links: authorLinks }
}

/** A thread of a project's forum, titled by the thread as its view titles it and described by its message */
async function getThreadMetadata(
  threadId: string,
  context: PlaceMetadataContext,
): Promise<PlaceMetadata | null> {
  const { synapse, signal, isBot } = context
  const thread = await synapse.discussionServicesClient.getRepoV1ThreadThreadId(
    { threadId },
    { signal },
  )
  if (!thread.title) {
    return null
  }
  const messageKey = thread.messageKey
  const [description, crawlerContent] = await Promise.all([
    messageKey
      ? readMessage(
          () =>
            synapse.discussionServicesClient.getRepoV1ThreadMessageUrl(
              { messageKey },
              { signal },
            ),
          signal,
          getTextOptions(isBot).maxLength,
        )
      : undefined,
    isBot ? getThreadCrawlerContent(thread, context) : undefined,
  ])
  const metadata = { title: thread.title, description }
  return crawlerContent
    ? {
        ...metadata,
        summary: {
          heading: thread.title,
          text: description,
          ...crawlerContent,
        },
      }
    : metadata
}

/** A `Synapse:` place names an entity, titled as its view is and described by its wiki, or a thread of its forum. */
export const getSynapseMetadata: PlaceMetadataLoader = (token, context) => {
  const place = parseSynapsePlaceToken(token)
  const { threadId } =
    place.area === 'discussion' ? parseDiscussionToken(place.areaToken) : {}
  return threadId
    ? getThreadMetadata(threadId, context)
    : getEntityMetadata(place.entityId, place.area, context)
}
