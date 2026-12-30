import { ENTITY_ID, FORUM, FORUM_THREAD, THREAD } from '@/utils/APIConstants'
import {
  DiscussionSearchRequest,
  DiscussionSearchResponse,
  Match,
  MessageURL,
  ReplyCount,
  ThreadCount,
} from '@sage-bionetworks/synapse-client'
import {
  CreateDiscussionReply,
  CreateDiscussionThread,
  DiscussionFilter,
  DiscussionReplyBundle,
  DiscussionThreadBundle,
  Forum,
  PaginatedIds,
  PaginatedResults,
  UpdateDiscussionReply,
  UpdateThreadMessageRequest,
  UpdateThreadTitleRequest,
} from '@sage-bionetworks/synapse-types'
import { http, HttpResponse } from 'msw'
import {
  getMockDiscussionMessage,
  mockDiscussionReplyBundles,
  mockDiscussionThreadBundles,
  mockForums,
} from '../../discussion/mock_discussion'
import mockProject from '../../entity/mockProject'
import { MOCK_USER_ID } from '../../user/mock_user_profile'
import { SynapseApiResponse } from '../handlers'
import BasicMockedCrudService from '../util/BasicMockedCrudService'

const REPLY = '/repo/v1/reply'

/** Host of the presigned URLs the mocked repository gives for thread and reply messages */
export const MOCK_DISCUSSION_MESSAGE_ORIGIN =
  'https://mock-discussion-bucket.s3.amazonaws.com'

/** Page size of the mocked search results */
export const MOCK_DISCUSSION_SEARCH_PAGE_SIZE = 10

const forumService = new BasicMockedCrudService<Forum, 'id'>({
  initialData: mockForums,
  idField: 'id',
  autoGenerateId: true,
})

function createThreadService() {
  return new BasicMockedCrudService<DiscussionThreadBundle, 'id'>({
    initialData: mockDiscussionThreadBundles,
    idField: 'id',
    autoGenerateId: true,
  })
}

function createReplyService() {
  return new BasicMockedCrudService<DiscussionReplyBundle, 'id'>({
    initialData: mockDiscussionReplyBundles,
    idField: 'id',
    autoGenerateId: true,
  })
}

let threadService = createThreadService()
let replyService = createReplyService()
/** Message markdown by message key; keys without an entry serve getMockDiscussionMessage */
let messageBodies = new Map<string, string>()

/**
 * Restores the mocked threads, replies and messages to the fixtures, undoing what earlier requests changed.
 * Call it in `afterEach` of tests that create, edit, delete, restore or pin threads or replies.
 */
export function resetDiscussionMockData() {
  threadService = createThreadService()
  replyService = createReplyService()
  messageBodies = new Map()
}

function matchesFilter(item: { isDeleted: boolean }, filter: DiscussionFilter) {
  switch (filter) {
    case DiscussionFilter.NO_FILTER:
      return true
    case DiscussionFilter.DELETED_ONLY:
      return item.isDeleted
    case DiscussionFilter.EXCLUDE_DELETED:
      return !item.isDeleted
  }
}

function getFilter(url: URL) {
  return (
    (url.searchParams.get('filter') as DiscussionFilter | null) ??
    DiscussionFilter.EXCLUDE_DELETED
  )
}

function getPage<T>(url: URL, items: T[]): PaginatedResults<T> {
  const offset = Number.parseInt(url.searchParams.get('offset') ?? '0')
  const limit = Number.parseInt(url.searchParams.get('limit') ?? '10')
  return {
    results: items.slice(offset, offset + limit),
    totalNumberOfResults: items.length,
  }
}

function getAllThreadsMatchingForum(forumId: string, filter: DiscussionFilter) {
  return threadService.getMany(
    thread => thread.forumId === forumId && matchesFilter(thread, filter),
  )
}

function getAllRepliesMatchingThread(
  threadId: string,
  filter: DiscussionFilter,
) {
  return replyService.getMany(
    reply => reply.threadId === threadId && matchesFilter(reply, filter),
  )
}

// Replies can only be ordered by CREATED_ON, the one DiscussionReplyOrder value
function sortRepliesByCreatedOn(
  replies: DiscussionReplyBundle[],
  ascending: boolean,
) {
  const direction = ascending ? 1 : -1
  return replies.toSorted(
    (a, b) =>
      direction *
      (new Date(a.createdOn).getTime() - new Date(b.createdOn).getTime()),
  )
}

function storeMessage(id: string, markdown: string) {
  const messageKey = `${id}/${crypto.randomUUID()}`
  messageBodies.set(messageKey, markdown)
  return messageKey
}

function getMessageUrl(url: URL): MessageURL {
  const messageKey = url.searchParams.get('messageKey') ?? ''
  return {
    messageUrl: `${MOCK_DISCUSSION_MESSAGE_ORIGIN}/${encodeURIComponent(messageKey)}`,
  }
}

function notFound(reason: string) {
  const resp: SynapseApiResponse<never> = {
    concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
    reason,
  }
  return HttpResponse.json(resp, { status: 404 })
}

function updateThread(
  threadId: string,
  update: Partial<DiscussionThreadBundle>,
) {
  const thread = threadService.getOneById(threadId)
  if (!thread) {
    return undefined
  }
  return threadService.update(threadId, {
    ...thread,
    ...update,
    modifiedOn: new Date().toISOString(),
    etag: crypto.randomUUID(),
  })
}

function setThreadFlag(
  threadId: string,
  flag: Pick<Partial<DiscussionThreadBundle>, 'isDeleted' | 'isPinned'>,
) {
  const updated = updateThread(threadId, flag)
  if (!updated) {
    return notFound(`MSW could not find a mock thread with ID ${threadId}`)
  }
  return new HttpResponse(null, { status: 200 })
}

export function getDiscussionHandlers(backendOrigin: string) {
  return [
    http.get<{ id: string }>(`${backendOrigin}${FORUM}/:id`, ({ params }) => {
      const match = forumService.getOneById(params.id)
      if (!match) {
        return notFound(
          `MSW could not find a mock forum object with ID ${params.id}`,
        )
      }
      return HttpResponse.json(match, { status: 200 })
    }),

    http.get(`${backendOrigin}${THREAD}/messageUrl`, ({ request }) =>
      HttpResponse.json(getMessageUrl(new URL(request.url)), { status: 200 }),
    ),

    http.get(`${backendOrigin}${REPLY}/messageUrl`, ({ request }) =>
      HttpResponse.json(getMessageUrl(new URL(request.url)), { status: 200 }),
    ),

    http.get(`${MOCK_DISCUSSION_MESSAGE_ORIGIN}/:messageKey`, ({ params }) => {
      const messageKey = decodeURIComponent(params.messageKey as string)
      return HttpResponse.text(
        messageBodies.get(messageKey) ?? getMockDiscussionMessage(messageKey),
      )
    }),

    http.get<{ id: string }>(`${backendOrigin}${THREAD}/:id`, ({ params }) => {
      const match = threadService.getOneById(params.id)
      if (!match) {
        return notFound(
          `MSW could not find a mock discussion thread bundle object with ID ${params.id}`,
        )
      }
      return HttpResponse.json(match, { status: 200 })
    }),

    http.post<never, CreateDiscussionThread>(
      `${backendOrigin}${THREAD}`,
      async ({ request }) => {
        const requestBody = await request.json()
        const now = new Date().toISOString()

        const newDiscussionThreadBundle = threadService.create({
          forumId: requestBody.forumId,
          projectId: mockProject.id,
          title: requestBody.title,
          createdOn: now,
          createdBy: String(MOCK_USER_ID),
          modifiedOn: now,
          etag: 'etag',
          messageKey: storeMessage(
            requestBody.forumId,
            requestBody.messageMarkdown,
          ),
          numberOfViews: 0,
          numberOfReplies: 0,
          lastActivity: now,
          activeAuthors: [String(MOCK_USER_ID)],
          isEdited: false,
          isDeleted: false,
          isPinned: false,
        })

        return HttpResponse.json(newDiscussionThreadBundle, { status: 201 })
      },
    ),

    http.put<{ threadId: string }, UpdateThreadTitleRequest>(
      `${backendOrigin}${THREAD}/:threadId/title`,
      async ({ params, request }) => {
        const { title } = await request.json()
        const updated = updateThread(params.threadId, { title, isEdited: true })
        if (!updated) {
          return notFound(
            `MSW could not find a mock thread with ID ${params.threadId}`,
          )
        }
        return HttpResponse.json(updated, { status: 200 })
      },
    ),

    http.put<{ threadId: string }, UpdateThreadMessageRequest>(
      `${backendOrigin}${THREAD}/:threadId/message`,
      async ({ params, request }) => {
        const { messageMarkdown } = await request.json()
        const updated = updateThread(params.threadId, {
          messageKey: storeMessage(params.threadId, messageMarkdown),
          isEdited: true,
        })
        if (!updated) {
          return notFound(
            `MSW could not find a mock thread with ID ${params.threadId}`,
          )
        }
        return HttpResponse.json(updated, { status: 200 })
      },
    ),

    http.put<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId/pin`,
      ({ params }) => setThreadFlag(params.threadId, { isPinned: true }),
    ),

    http.put<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId/unpin`,
      ({ params }) => setThreadFlag(params.threadId, { isPinned: false }),
    ),

    http.put<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId/restore`,
      ({ params }) => setThreadFlag(params.threadId, { isDeleted: false }),
    ),

    http.delete<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId`,
      ({ params }) => setThreadFlag(params.threadId, { isDeleted: true }),
    ),

    http.get<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId/replies`,
      ({ params, request }) => {
        const url = new URL(request.url)
        const ascending = url.searchParams.get('ascending') !== 'false'
        const replies = sortRepliesByCreatedOn(
          getAllRepliesMatchingThread(params.threadId, getFilter(url)),
          ascending,
        )
        return HttpResponse.json(getPage(url, replies), { status: 200 })
      },
    ),

    http.get<{ threadId: string }>(
      `${backendOrigin}${THREAD}/:threadId/replycount`,
      ({ params, request }) => {
        const resp: ReplyCount = {
          count: getAllRepliesMatchingThread(
            params.threadId,
            getFilter(new URL(request.url)),
          ).length,
        }
        return HttpResponse.json(resp, { status: 200 })
      },
    ),

    http.get<{ replyId: string }>(
      `${backendOrigin}${REPLY}/:replyId`,
      ({ params }) => {
        const match = replyService.getOneById(params.replyId)
        if (!match) {
          return notFound(
            `MSW could not find a mock reply with ID ${params.replyId}`,
          )
        }
        return HttpResponse.json(match, { status: 200 })
      },
    ),

    http.post<never, CreateDiscussionReply>(
      `${backendOrigin}${REPLY}`,
      async ({ request }) => {
        const { threadId, messageMarkdown } = await request.json()
        const thread = threadService.getOneById(threadId)
        if (!thread) {
          return notFound(
            `MSW could not find a mock thread with ID ${threadId}`,
          )
        }
        const now = new Date().toISOString()
        const newReply = replyService.create({
          threadId,
          forumId: thread.forumId,
          projectId: thread.projectId,
          messageKey: storeMessage(threadId, messageMarkdown),
          createdBy: String(MOCK_USER_ID),
          createdOn: now,
          modifiedOn: now,
          etag: 'etag',
          isEdited: false,
          isDeleted: false,
        })
        updateThread(threadId, {
          numberOfReplies: thread.numberOfReplies + 1,
          lastActivity: now,
        })
        return HttpResponse.json(newReply, { status: 201 })
      },
    ),

    http.put<{ replyId: string }, UpdateDiscussionReply>(
      `${backendOrigin}${REPLY}/:replyId/message`,
      async ({ params, request }) => {
        const { messageMarkdown } = await request.json()
        const reply = replyService.getOneById(params.replyId)
        if (!reply) {
          return notFound(
            `MSW could not find a mock reply with ID ${params.replyId}`,
          )
        }
        const updated = replyService.update(params.replyId, {
          ...reply,
          messageKey: storeMessage(params.replyId, messageMarkdown),
          modifiedOn: new Date().toISOString(),
          isEdited: true,
        })
        return HttpResponse.json(updated, { status: 200 })
      },
    ),

    http.delete<{ replyId: string }>(
      `${backendOrigin}${REPLY}/:replyId`,
      ({ params }) => {
        const reply = replyService.getOneById(params.replyId)
        if (!reply) {
          return notFound(
            `MSW could not find a mock reply with ID ${params.replyId}`,
          )
        }
        replyService.update(params.replyId, { ...reply, isDeleted: true })
        return new HttpResponse(null, { status: 200 })
      },
    ),

    http.get<{ forumId: string }>(
      `${backendOrigin}${FORUM_THREAD(':forumId')}`,
      ({ params, request }) => {
        const url = new URL(request.url)
        const matchingThreads = getAllThreadsMatchingForum(
          params.forumId,
          getFilter(url),
        )
        return HttpResponse.json(getPage(url, matchingThreads), {
          status: 200,
        })
      },
    ),

    http.get<{ forumId: string }>(
      `${backendOrigin}${FORUM}/:forumId/threadcount`,
      ({ params, request }) => {
        const resp: ThreadCount = {
          count: getAllThreadsMatchingForum(
            params.forumId,
            getFilter(new URL(request.url)),
          ).length,
        }
        return HttpResponse.json(resp, { status: 200 })
      },
    ),

    http.post<{ forumId: string }, DiscussionSearchRequest>(
      `${backendOrigin}${FORUM}/:forumId/search`,
      async ({ params, request }) => {
        const { searchString = '', nextPageToken } = await request.json()
        const searchTerm = searchString.toLowerCase()
        const threadMatches: Match[] = getAllThreadsMatchingForum(
          params.forumId,
          DiscussionFilter.EXCLUDE_DELETED,
        )
          .filter(thread => thread.title.toLowerCase().includes(searchTerm))
          .map(thread => ({ forumId: thread.forumId, threadId: thread.id }))
        const offset = nextPageToken ? Number.parseInt(nextPageToken) : 0
        const end = offset + MOCK_DISCUSSION_SEARCH_PAGE_SIZE
        const resp: DiscussionSearchResponse = {
          matches: threadMatches.slice(offset, end),
          nextPageToken: end < threadMatches.length ? String(end) : undefined,
        }
        return HttpResponse.json(resp, { status: 200 })
      },
    ),

    http.get(`${backendOrigin}${ENTITY_ID(':id')}/threads`, ({ request }) => {
      // Mock threads don't track which entities they reference, so treat every active thread as a match
      const referencingThreads = threadService.getMany(
        thread => !thread.isDeleted,
      )
      return HttpResponse.json(
        getPage(new URL(request.url), referencingThreads),
        { status: 200 },
      )
    }),

    http.get(`${backendOrigin}${FORUM}/:id/moderators`, () => {
      const resp: PaginatedIds = {
        results: [String(MOCK_USER_ID)],
        totalNumberOfResults: 1,
      }
      return HttpResponse.json(resp, { status: 200 })
    }),
  ]
}
