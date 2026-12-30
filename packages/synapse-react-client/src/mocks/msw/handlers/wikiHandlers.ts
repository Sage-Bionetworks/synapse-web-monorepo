import { WIKI_OBJECT_TYPE, WIKI_PAGE, WIKI_PAGE_ID } from '@/utils/APIConstants'
import {
  FileHandleResults,
  ObjectType,
  WikiPage,
  WikiPageKey,
} from '@sage-bionetworks/synapse-types'
import {
  V2WikiHeader,
  V2WikiHistorySnapshot,
  V2WikiOrderHint,
  V2WikiPage,
} from '@sage-bionetworks/synapse-client'
import { http, HttpResponse } from 'msw'
import { MOCK_WIKI_ETAG, mockWikiPages } from '../../mockWiki'
import { mockWikiPageKeys } from '../../mockWikiPageKey'
import { MOCK_USER_ID } from '../../user/mock_user_profile'
import { SynapseApiResponse } from '../handlers'
import BasicMockedCrudService from '../util/BasicMockedCrudService'

const wikiOwnerObjectTypes = [
  ObjectType.ENTITY,
  ObjectType.ACCESS_REQUIREMENT,
  ObjectType.EVALUATION,
]

function createMockWikiPageService() {
  return new BasicMockedCrudService<WikiPage, 'id'>({
    initialData: mockWikiPages,
    idField: 'id',
    autoGenerateId: true,
  })
}

function createMockWikiPageKeyService() {
  return new BasicMockedCrudService<WikiPageKey>({
    initialData: mockWikiPageKeys,
  })
}

let mockWikiPageService = createMockWikiPageService()
let mockWikiPageKeyService = createMockWikiPageKeyService()
const mockWikiOrderHints = new Map<string, string[]>()

/** Restores the mock wikis' pages, root keys and order hints to their fixtures, undoing any saves. */
export function resetMockWikiData() {
  mockWikiPageService = createMockWikiPageService()
  mockWikiPageKeyService = createMockWikiPageKeyService()
  mockWikiOrderHints.clear()
}

export function getWikiPage(backendOrigin: string) {
  return wikiOwnerObjectTypes.map(ownerObjectType => {
    return http.get(
      `${backendOrigin}${WIKI_PAGE_ID(
        ownerObjectType,
        ':ownerObjectId',
        ':wikiPageId',
      )}`,
      ({ params }) => {
        let status = 404
        let response: SynapseApiResponse<WikiPage> = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `Mock Service worker could not find a wiki page with ID ${params.wikiPageId}`,
        }

        const wikiPage = mockWikiPageService.getOneById(
          params.wikiPageId as string,
        )
        if (wikiPage) {
          response = wikiPage
          status = 200
        }
        return HttpResponse.json(response, { status })
      },
    )
  })
}

export const getWikiHandlers = (backendOrigin: string) => [
  ...getWikiPage(backendOrigin),
  http.get(
    `${backendOrigin}/repo/v1/:objectType/:objectId/wiki2/:wikiId/attachmenthandles`,
    () => {
      const status = 200
      const response: SynapseApiResponse<FileHandleResults> = {
        list: [],
      }
      return HttpResponse.json(response, { status })
    },
  ),
]

export function getRootWikiPageKeyHandler(backendOrigin: string) {
  return wikiOwnerObjectTypes.map(ownerObjectType => {
    return http.get(
      `${backendOrigin}${WIKI_OBJECT_TYPE(
        ownerObjectType,
      )}/:ownerObjectId/wikikey`,

      ({ params }) => {
        let status = 404
        let response: SynapseApiResponse<WikiPageKey> = {
          concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
          reason: `Mock Service worker could not find a WikiPageKey for ${ownerObjectType} ${params.ownerObjectId}`,
        }
        const wikiPageKey = mockWikiPageKeyService.getOneByPredicate(
          wikiPageKey =>
            wikiPageKey.ownerObjectId === params.ownerObjectId &&
            mockWikiPageService.getOneById(wikiPageKey.wikiPageId) !==
              undefined,
        )

        if (wikiPageKey) {
          response = wikiPageKey
          status = 200
        }

        return HttpResponse.json(response, { status })
      },
    )
  })
}

/** The owner types whose root wiki page the API serves at `GET /<type>/{ownerId}/wiki` */
const rootWikiPageOwnerObjectTypes = [ObjectType.ENTITY, ObjectType.EVALUATION]

/** Serves `GET /entity/:id/wiki` and `GET /evaluation/:id/wiki`: the owner's root wiki page, or 404 when it has none */
export function getRootWikiPageHandler(backendOrigin: string) {
  return rootWikiPageOwnerObjectTypes.map(ownerObjectType =>
    http.get(
      `${backendOrigin}${WIKI_PAGE(ownerObjectType, ':ownerObjectId')}`,
      ({ params }) => {
        const wikiPageKey = mockWikiPageKeyService.getOneByPredicate(
          key => key.ownerObjectId === params.ownerObjectId,
        )
        const wikiPage =
          wikiPageKey && mockWikiPageService.getOneById(wikiPageKey.wikiPageId)
        if (!wikiPage) {
          const response: SynapseApiResponse<WikiPage> = {
            concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
            reason: `Mock Service worker could not find a root wiki page for ${ownerObjectType} ${params.ownerObjectId}`,
          }
          return HttpResponse.json(response, { status: 404 })
        }
        return HttpResponse.json(wikiPage, { status: 200 })
      },
    ),
  )
}

export function createWikiPage(backendOrigin: string) {
  return wikiOwnerObjectTypes.map(ownerObjectType => {
    return http.post<{ ownerObjectId: string }, WikiPage>(
      `${backendOrigin}${WIKI_PAGE(ownerObjectType, ':ownerObjectId')}`,
      async ({ params, request }) => {
        const requestBody: WikiPage = await request.json()
        const now = new Date().toISOString()
        const created = mockWikiPageService.create({
          ...requestBody,
          etag: MOCK_WIKI_ETAG,
          createdBy: String(MOCK_USER_ID),
          createdOn: now,
          modifiedBy: String(MOCK_USER_ID),
          modifiedOn: now,
        })
        mockWikiPageKeyService.create({
          ownerObjectType,
          ownerObjectId: params.ownerObjectId,
          wikiPageId: created.id,
        })

        return HttpResponse.json(created, { status: 201 })
      },
    )
  })
}

export function updateWikiPage(backendOrigin: string) {
  return wikiOwnerObjectTypes.map(ownerObjectType => {
    return http.put<{ ownerObjectId: string; wikiPageId: string }, WikiPage>(
      `${backendOrigin}${WIKI_PAGE_ID(
        ownerObjectType,
        ':ownerObjectId',
        ':wikiPageId',
      )}`,
      async ({ request }) => {
        const requestBody: WikiPage = await request.json()
        const updated = mockWikiPageService.update(
          requestBody.id,
          requestBody,
          'replace',
        )
        return HttpResponse.json(updated, { status: 201 })
      },
    )
  })
}

/** The markdown file handle of every mock V2 wiki page. */
export const MOCK_WIKI_MARKDOWN_FILE_HANDLE_ID =
  'mock-wiki-markdown-file-handle'

function toV2WikiPage(wikiPage: WikiPage): V2WikiPage {
  const { markdown: _markdown, ...rest } = wikiPage
  return { ...rest, markdownFileHandleId: MOCK_WIKI_MARKDOWN_FILE_HANDLE_ID }
}

function notFound(wikiId: string) {
  return HttpResponse.json(
    {
      concreteType: 'org.sagebionetworks.repo.model.ErrorResponse',
      reason: `Mock Service worker could not find a wiki page with ID ${wikiId}`,
    },
    { status: 404 },
  )
}

function deleteWikiPageAndDescendants(wikiId: string) {
  mockWikiPageService
    .getMany(wikiPage => wikiPage.parentWikiId === wikiId)
    .forEach(child => deleteWikiPageAndDescendants(child.id))
  mockWikiPageService.delete(wikiId)
}

/** Deletes, restores, reads and re-parents the mock wiki pages through the V2 API. */
export function getWikiV2PageHandlers(backendOrigin: string) {
  return wikiOwnerObjectTypes.flatMap(ownerObjectType => {
    const wikiPagePath = `${backendOrigin}${WIKI_OBJECT_TYPE(ownerObjectType)}/:ownerId/wiki2/:wikiId`
    return [
      http.delete(wikiPagePath, ({ params }) => {
        const wikiId = params.wikiId as string
        if (!mockWikiPageService.getOneById(wikiId)) {
          return notFound(wikiId)
        }
        deleteWikiPageAndDescendants(wikiId)
        return new HttpResponse(null, { status: 200 })
      }),
      http.get(wikiPagePath, ({ params }) => {
        const wikiPage = mockWikiPageService.getOneById(params.wikiId as string)
        return wikiPage
          ? HttpResponse.json(toV2WikiPage(wikiPage))
          : notFound(params.wikiId as string)
      }),
      http.put<{ ownerId: string; wikiId: string }, V2WikiPage>(
        wikiPagePath,
        async ({ params, request }) => {
          const wikiPage = mockWikiPageService.getOneById(params.wikiId)
          if (!wikiPage) {
            return notFound(params.wikiId)
          }
          const { parentWikiId, title } = await request.json()
          const updated = mockWikiPageService.update(
            params.wikiId,
            { ...wikiPage, parentWikiId, title: title ?? wikiPage.title },
            'replace',
          )
          return HttpResponse.json(updated && toV2WikiPage(updated))
        },
      ),
      // The mock pages each have one version, so restoring one leaves the page as it is
      http.put(`${wikiPagePath}/:wikiVersion`, ({ params }) => {
        const wikiPage = mockWikiPageService.getOneById(params.wikiId as string)
        return wikiPage
          ? HttpResponse.json(toV2WikiPage(wikiPage))
          : notFound(params.wikiId as string)
      }),
    ]
  })
}

/** Serves and saves each entity wiki's order hint, which starts empty. */
export function getWikiOrderHintCrudHandlers(backendOrigin: string) {
  const orderHintPath = `${backendOrigin}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wiki2orderhint`
  const toOrderHint = (ownerId: string): V2WikiOrderHint => ({
    ownerId,
    ownerObjectType: 'ENTITY',
    idList: mockWikiOrderHints.get(ownerId) ?? [],
    etag: MOCK_WIKI_ETAG,
  })
  return [
    http.get(orderHintPath, ({ params }) =>
      HttpResponse.json(toOrderHint(params.ownerId as string)),
    ),
    http.put<{ ownerId: string }, V2WikiOrderHint>(
      orderHintPath,
      async ({ params, request }) => {
        const { idList } = await request.json()
        mockWikiOrderHints.set(params.ownerId, idList ?? [])
        return HttpResponse.json(toOrderHint(params.ownerId))
      },
    ),
  ]
}

function getOwnerWikiPages(ownerObjectId: string) {
  const wikiPageIds = new Set(
    mockWikiPageKeyService
      .getAll()
      .filter(key => key.ownerObjectId === ownerObjectId)
      .map(key => key.wikiPageId),
  )
  return mockWikiPageService
    .getAll()
    .filter(wikiPage => wikiPageIds.has(wikiPage.id))
}

function getPage<T>(results: T[], url: URL) {
  const offset = Number(url.searchParams.get('offset') ?? 0)
  const limit = Number(url.searchParams.get('limit') ?? results.length)
  return {
    results: results.slice(offset, offset + limit),
    totalNumberOfResults: results.length,
  }
}

/** Serves `headers` as the header tree of every entity's wiki. */
export function getWikiHeaderTreeHandler(
  backendOrigin: string,
  headers: V2WikiHeader[],
) {
  return http.get(
    `${backendOrigin}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wikiheadertree2`,
    ({ request }) => HttpResponse.json(getPage(headers, new URL(request.url))),
  )
}

/** Serves `snapshots` a page at a time as the history of every entity wiki page. */
export function getWikiHistoryHandler(
  backendOrigin: string,
  snapshots: V2WikiHistorySnapshot[],
) {
  return http.get(
    `${backendOrigin}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wiki2/:wikiId/wikihistory`,
    ({ request }) =>
      HttpResponse.json(getPage(snapshots, new URL(request.url))),
  )
}

/** Serves `idList` as the order hint of every entity's wiki. */
export function getWikiOrderHintHandler(
  backendOrigin: string,
  idList: string[],
) {
  return http.get(
    `${backendOrigin}${WIKI_OBJECT_TYPE(ObjectType.ENTITY)}/:ownerId/wiki2orderhint`,
    ({ params }) => {
      const orderHint: V2WikiOrderHint = {
        ownerId: params.ownerId as string,
        ownerObjectType: 'ENTITY',
        idList,
        etag: MOCK_WIKI_ETAG,
      }
      return HttpResponse.json(orderHint)
    },
  )
}

/** The header tree, history and order hint of the mock wikis, whose pages each have one version. */
export function getWikiNavigationHandlers(backendOrigin: string) {
  return [
    ...wikiOwnerObjectTypes.map(ownerObjectType =>
      http.get(
        `${backendOrigin}${WIKI_OBJECT_TYPE(ownerObjectType)}/:ownerId/wikiheadertree2`,
        ({ params, request }) => {
          const headers: V2WikiHeader[] = getOwnerWikiPages(
            params.ownerId as string,
          ).map(wikiPage => ({
            id: wikiPage.id,
            title: wikiPage.title,
            parentId: wikiPage.parentWikiId,
          }))
          return HttpResponse.json(getPage(headers, new URL(request.url)))
        },
      ),
    ),
    ...wikiOwnerObjectTypes.map(ownerObjectType =>
      http.get(
        `${backendOrigin}${WIKI_OBJECT_TYPE(ownerObjectType)}/:ownerId/wiki2/:wikiId/wikihistory`,
        ({ params, request }) => {
          const wikiPage = mockWikiPageService.getOneById(
            params.wikiId as string,
          )
          const history: V2WikiHistorySnapshot[] = wikiPage
            ? [
                {
                  version: '0',
                  modifiedOn: wikiPage.modifiedOn,
                  modifiedBy: wikiPage.modifiedBy,
                },
              ]
            : []
          return HttpResponse.json(getPage(history, new URL(request.url)))
        },
      ),
    ),
    ...getWikiOrderHintCrudHandlers(backendOrigin),
  ]
}

export function getAllWikiHandlers(backendOrigin: string) {
  return [
    ...getWikiHandlers(backendOrigin),
    ...getRootWikiPageKeyHandler(backendOrigin),
    ...getRootWikiPageHandler(backendOrigin),
    ...createWikiPage(backendOrigin),
    ...updateWikiPage(backendOrigin),
    ...getWikiV2PageHandlers(backendOrigin),
    ...getWikiNavigationHandlers(backendOrigin),
  ]
}
