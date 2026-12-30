import { server } from '@/mocks/msw/server'
import {
  MOCK_WIKI_MARKDOWN_FILE_HANDLE_ID,
  resetMockWikiData,
} from '@/mocks/msw/handlers/wikiHandlers'
import { mockToUAccessRequirementWithWikiPageKey } from '@/mocks/accessRequirement/mockAccessRequirements'
import { mockFileHandle } from '@/mocks/mock_file_handle'
import { mockEntityRootWikiPage, mockEntityWikiPage } from '@/mocks/mockWiki'
import { mockEntityWikiPageKey } from '@/mocks/mockWikiPageKey'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { MOCK_CONTEXT_VALUE } from '@/mocks/MockSynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { WIKI_OBJECT_TYPE } from '@/utils/APIConstants'
import { V2WikiOrderHint } from '@sage-bionetworks/synapse-client'
import {
  FileHandle,
  ObjectType,
  WikiPage,
} from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useCreateWikiPage,
  useGetRootWikiPageKey,
  useGetWikiAttachments,
  useGetWikiPage,
  useUpdateWikiPage,
} from './useWiki'
import {
  useDeleteWikiPage,
  useMoveWikiPage,
  useRestoreWikiPageVersion,
  useUpdateWikiOrderHint,
} from './useWikiMutations'
import {
  useGetWikiHeaderTree,
  useGetWikiHistoryInfinite,
  useGetWikiOrderHint,
  useGetWikiPageVersion,
} from './useWikiNavigation'
import type { WikiPageReference } from './WikiPageReference'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const OWNER_ID = mockEntityWikiPageKey.ownerObjectId
const OWNER_PATH = `${REPO}/repo/v1/entity/${OWNER_ID}`

const subpage: WikiPageReference = {
  ownerObjectType: ObjectType.ENTITY,
  ownerObjectId: OWNER_ID,
  wikiPageId: mockEntityWikiPage.id,
}

/** A page of each owner type that can have a wiki. The mock repository finds pages by ID alone. */
const wikiPagesOfEachOwnerType: WikiPageReference[] = [
  subpage,
  {
    ownerObjectType: ObjectType.EVALUATION,
    ownerObjectId: '9614112',
    wikiPageId: mockEntityWikiPage.id,
  },
  {
    ownerObjectType: ObjectType.ACCESS_REQUIREMENT,
    ownerObjectId: mockToUAccessRequirementWithWikiPageKey.ownerObjectId,
    wikiPageId: mockToUAccessRequirementWithWikiPageKey.wikiPageId,
  },
]

/** The path of a page's V2 API, without the repository origin. */
function v2WikiPagePath(wikiPage: WikiPageReference) {
  return `${WIKI_OBJECT_TYPE(wikiPage.ownerObjectType)}/${wikiPage.ownerObjectId}/wiki2/${wikiPage.wikiPageId}`
}

/** The V2 API path pattern of every page of owners of a type. */
function v2WikiPagePattern(ownerObjectType: ObjectType) {
  return `${REPO}${WIKI_OBJECT_TYPE(ownerObjectType)}/:ownerId/wiki2/:wikiId`
}

afterEach(() => resetMockWikiData())

type RecordedRequest = { method: string; path: string; body: unknown }

/**
 * Records each request to `path` and lets the default handlers answer it, so the mock wikis
 * change as the repository's would.
 */
function recordRequests(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
) {
  const requests: RecordedRequest[] = []
  server.use(
    http.all(path, async ({ request }) => {
      if (request.method !== method) {
        return
      }
      const text = await request.clone().text()
      requests.push({
        method: request.method,
        path: new URL(request.url).pathname,
        body: text ? JSON.parse(text) : undefined,
      })
    }),
  )
  return requests
}

function renderWithQueryClient<T>(hook: () => T) {
  const { wrapperFn: wrapper, queryClient } = createWrapperAndQueryClient()
  return { ...renderHook(hook, { wrapper }), queryClient }
}

function headerTitles(headers: { id?: string; title?: string }[] | undefined) {
  return headers?.map(header => header.title)
}

describe('useUpdateWikiPage', () => {
  it('PUTs the page and refreshes the titles and history that show it', async () => {
    const puts = recordRequests('PUT', `${OWNER_PATH}/wiki/:wikiId`)
    const historyGets = recordRequests(
      'GET',
      `${OWNER_PATH}/wiki2/:wikiId/wikihistory`,
    )
    const onSuccess = vi.fn()
    const { result } = renderWithQueryClient(() => ({
      page: useGetWikiPage(subpage),
      tree: useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      history: useGetWikiHistoryInfinite(subpage),
      update: useUpdateWikiPage({ onSuccess }),
    }))
    await waitFor(() => {
      expect(result.current.page.isSuccess).toBe(true)
      expect(result.current.tree.isSuccess).toBe(true)
      expect(result.current.history.isSuccess).toBe(true)
    })
    expect(headerTitles(result.current.tree.data)).toContain(
      mockEntityWikiPage.title,
    )

    const updated: WikiPage = {
      ...mockEntityWikiPage,
      title: 'Renamed',
      markdown: 'new markdown',
    }
    await act(() =>
      result.current.update.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage: updated,
      }),
    )

    expect(puts).toEqual([
      {
        method: 'PUT',
        path: `/repo/v1/entity/${OWNER_ID}/wiki/${mockEntityWikiPage.id}`,
        body: updated,
      },
    ])
    await waitFor(() =>
      expect(headerTitles(result.current.tree.data)).toContain('Renamed'),
    )
    expect(historyGets).toHaveLength(2)
    expect(onSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ id: mockEntityWikiPage.id, title: 'Renamed' }),
      expect.objectContaining({ wikiPage: updated }),
      undefined,
      expect.anything(),
    )
  })

  it('leaves the titles alone when the title did not change', async () => {
    const treeGets = recordRequests('GET', `${OWNER_PATH}/wikiheadertree2`)
    const { result } = renderWithQueryClient(() => ({
      page: useGetWikiPage(subpage),
      tree: useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      update: useUpdateWikiPage(),
    }))
    await waitFor(() => {
      expect(result.current.page.isSuccess).toBe(true)
      expect(result.current.tree.isSuccess).toBe(true)
    })

    await act(() =>
      result.current.update.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage: { ...mockEntityWikiPage, markdown: 'new markdown' },
      }),
    )

    await waitFor(() =>
      expect(result.current.page.data?.markdown).toBe('new markdown'),
    )
    expect(treeGets).toHaveLength(1)
  })

  it("refreshes the page's attachments, so files attached in the edit show", async () => {
    let attachments: FileHandle[] = []
    server.use(
      http.get(`${OWNER_PATH}/wiki2/:wikiId/attachmenthandles`, () =>
        HttpResponse.json({ list: attachments }),
      ),
    )
    const { result } = renderWithQueryClient(() => ({
      attachments: useGetWikiAttachments(subpage),
      update: useUpdateWikiPage(),
    }))
    await waitFor(() =>
      expect(result.current.attachments.data?.list).toEqual([]),
    )

    attachments = [mockFileHandle]
    await act(() =>
      result.current.update.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage: {
          ...mockEntityWikiPage,
          attachmentFileHandleIds: [mockFileHandle.id],
        },
      }),
    )

    await waitFor(() =>
      expect(result.current.attachments.data?.list).toEqual([mockFileHandle]),
    )
  })

  it('fails for an owner that cannot have a wiki', async () => {
    const { result } = renderWithQueryClient(() => useUpdateWikiPage())

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          ownerObjectType: ObjectType.TEAM,
          ownerObjectId: '1',
          wikiPage: mockEntityWikiPage,
        }),
      ).rejects.toThrow('cannot have a wiki')
    })
  })
})

describe('useCreateWikiPage', () => {
  it("POSTs the page and adds it to the owner's tree", async () => {
    const posts = recordRequests('POST', `${OWNER_PATH}/wiki`)
    const { result } = renderWithQueryClient(() => ({
      tree: useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      create: useCreateWikiPage(),
    }))
    await waitFor(() => expect(result.current.tree.isSuccess).toBe(true))

    const wikiPage = {
      parentWikiId: mockEntityRootWikiPage.id,
      title: 'New page',
      markdown: '',
      attachmentFileHandleIds: [],
    }
    await act(() =>
      result.current.create.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage,
      }),
    )

    expect(posts).toEqual([
      {
        method: 'POST',
        path: `/repo/v1/entity/${OWNER_ID}/wiki`,
        body: wikiPage,
      },
    ])
    await waitFor(() =>
      expect(headerTitles(result.current.tree.data)).toContain('New page'),
    )
  })

  it("makes a page created without a parent the owner's root page", async () => {
    const ownerId = 'syn-without-wiki'
    const { result } = renderWithQueryClient(() => ({
      rootKey: useGetRootWikiPageKey(ObjectType.ENTITY, ownerId),
      create: useCreateWikiPage(),
    }))
    await waitFor(() => expect(result.current.rootKey.data).toBeNull())

    const created = await act(() =>
      result.current.create.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: ownerId,
        wikiPage: { title: '', markdown: '', attachmentFileHandleIds: [] },
      }),
    )

    await waitFor(() =>
      expect(result.current.rootKey.data).toEqual({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: ownerId,
        wikiPageId: created.id,
      }),
    )
  })
})

describe('useRestoreWikiPageVersion', () => {
  it.each(wikiPagesOfEachOwnerType)(
    'PUTs the version through the $ownerObjectType wiki API',
    async wikiPage => {
      const puts = recordRequests(
        'PUT',
        `${v2WikiPagePattern(wikiPage.ownerObjectType)}/:version`,
      )
      const { result } = renderWithQueryClient(() =>
        useRestoreWikiPageVersion(),
      )

      await act(() => result.current.mutateAsync({ wikiPage, wikiVersion: 3 }))

      expect(puts).toEqual([
        {
          method: 'PUT',
          path: `${v2WikiPagePath(wikiPage)}/3`,
          body: undefined,
        },
      ])
    },
  )

  it('reloads the page, its attachments and its history, but not its saved versions', async () => {
    const pageGets: (string | null)[] = []
    server.use(
      http.get(`${OWNER_PATH}/wiki/:wikiId`, ({ request }) => {
        pageGets.push(new URL(request.url).searchParams.get('wikiVersion'))
      }),
    )
    const attachmentGets = recordRequests(
      'GET',
      `${OWNER_PATH}/wiki2/:wikiId/attachmenthandles`,
    )
    const historyGets = recordRequests(
      'GET',
      `${OWNER_PATH}/wiki2/:wikiId/wikihistory`,
    )
    const { result } = renderWithQueryClient(() => ({
      page: useGetWikiPage(subpage),
      version: useGetWikiPageVersion(subpage, 3),
      attachments: useGetWikiAttachments(subpage),
      history: useGetWikiHistoryInfinite(subpage),
      restore: useRestoreWikiPageVersion(),
    }))
    await waitFor(() => {
      expect(result.current.page.isSuccess).toBe(true)
      expect(result.current.version.isSuccess).toBe(true)
      expect(result.current.attachments.isSuccess).toBe(true)
      expect(result.current.history.isSuccess).toBe(true)
    })

    await act(() =>
      result.current.restore.mutateAsync({ wikiPage: subpage, wikiVersion: 3 }),
    )

    expect(pageGets.filter(wikiVersion => wikiVersion === null)).toHaveLength(2)
    expect(pageGets.filter(wikiVersion => wikiVersion === '3')).toHaveLength(1)
    expect(attachmentGets).toHaveLength(2)
    expect(historyGets).toHaveLength(2)
  })
})

describe('useUpdateWikiOrderHint', () => {
  it('PUTs the new order with the etag the repository has now, and caches what it saved', async () => {
    let orderHint: V2WikiOrderHint = {
      ownerId: OWNER_ID,
      ownerObjectType: 'ENTITY',
      idList: [],
      etag: 'etag-1',
    }
    let gets = 0
    const puts: unknown[] = []
    server.use(
      http.get(`${OWNER_PATH}/wiki2orderhint`, () => {
        gets++
        return HttpResponse.json(orderHint)
      }),
      http.put(`${OWNER_PATH}/wiki2orderhint`, async ({ request }) => {
        const body = (await request.json()) as V2WikiOrderHint
        puts.push(body)
        orderHint = { ...body, etag: 'etag-3' }
        return HttpResponse.json(orderHint)
      }),
    )
    const { result } = renderWithQueryClient(() => ({
      orderHint: useGetWikiOrderHint(OWNER_ID),
      update: useUpdateWikiOrderHint(),
    }))
    await waitFor(() =>
      expect(result.current.orderHint.data?.etag).toBe('etag-1'),
    )
    // Someone else saved an order after this client cached the hint
    orderHint = { ...orderHint, etag: 'etag-2' }

    const idList = [mockEntityWikiPage.id, mockEntityRootWikiPage.id]
    await act(() =>
      result.current.update.mutateAsync({ entityId: OWNER_ID, idList }),
    )

    expect(puts).toEqual([
      {
        ownerId: OWNER_ID,
        ownerObjectType: 'ENTITY',
        idList,
        etag: 'etag-2',
      },
    ])
    await waitFor(() =>
      expect(result.current.orderHint.data).toEqual({
        ownerId: OWNER_ID,
        ownerObjectType: 'ENTITY',
        idList,
        etag: 'etag-3',
      }),
    )
    // The cached hint's first read, and the read for the PUT's etag
    expect(gets).toBe(2)
  })
})

describe('useMoveWikiPage', () => {
  it.each(wikiPagesOfEachOwnerType)(
    'reads and PUTs the V2 page through the $ownerObjectType wiki API',
    async wikiPage => {
      const pattern = v2WikiPagePattern(wikiPage.ownerObjectType)
      const gets = recordRequests('GET', pattern)
      const puts = recordRequests('PUT', pattern)
      const { result } = renderWithQueryClient(() => useMoveWikiPage())

      await act(() =>
        result.current.mutateAsync({ wikiPage, parentWikiId: 'new-parent' }),
      )

      expect(gets).toEqual([
        { method: 'GET', path: v2WikiPagePath(wikiPage), body: undefined },
      ])
      expect(puts).toEqual([
        {
          method: 'PUT',
          path: v2WikiPagePath(wikiPage),
          body: expect.objectContaining({
            id: wikiPage.wikiPageId,
            parentWikiId: 'new-parent',
          }),
        },
      ])
    },
  )

  it('PUTs the V2 page with its new parent and moves it in the cached tree at once', async () => {
    const puts = recordRequests('PUT', `${OWNER_PATH}/wiki2/:wikiId`)
    const { result } = renderWithQueryClient(() => ({
      tree: useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      create: useCreateWikiPage(),
      move: useMoveWikiPage(),
    }))
    await waitFor(() => expect(result.current.tree.isSuccess).toBe(true))
    const newParent = await act(() =>
      result.current.create.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage: {
          parentWikiId: mockEntityRootWikiPage.id,
          title: 'New parent',
          markdown: '',
          attachmentFileHandleIds: [],
        },
      }),
    )

    await act(() =>
      result.current.move.mutateAsync({
        wikiPage: subpage,
        parentWikiId: newParent.id!,
      }),
    )

    expect(puts).toEqual([
      {
        method: 'PUT',
        path: `/repo/v1/entity/${OWNER_ID}/wiki2/${mockEntityWikiPage.id}`,
        body: expect.objectContaining({
          id: mockEntityWikiPage.id,
          parentWikiId: newParent.id,
          markdownFileHandleId: MOCK_WIKI_MARKDOWN_FILE_HANDLE_ID,
          attachmentFileHandleIds: mockEntityWikiPage.attachmentFileHandleIds,
        }),
      },
    ])
    const movedParentId = () =>
      result.current.tree.data?.find(
        header => header.id === mockEntityWikiPage.id,
      )?.parentId
    expect(movedParentId()).toBe(newParent.id)
    // The tree read again after the move agrees with the cached one
    await waitFor(() => expect(result.current.tree.isFetching).toBe(false))
    expect(movedParentId()).toBe(newParent.id)
  })
})

describe('useDeleteWikiPage', () => {
  it.each(wikiPagesOfEachOwnerType)(
    'DELETEs the page through the $ownerObjectType wiki API',
    async wikiPage => {
      const deletes = recordRequests(
        'DELETE',
        v2WikiPagePattern(wikiPage.ownerObjectType),
      )
      const { result } = renderWithQueryClient(() => useDeleteWikiPage())

      await act(() => result.current.mutateAsync(wikiPage))

      expect(deletes).toEqual([
        { method: 'DELETE', path: v2WikiPagePath(wikiPage), body: undefined },
      ])
    },
  )

  it('drops the page from the tree and forgets the queries of it and the pages beneath it', async () => {
    const { keyFactory } = MOCK_CONTEXT_VALUE
    const { result, queryClient } = renderWithQueryClient(() => ({
      tree: useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      create: useCreateWikiPage(),
      delete: useDeleteWikiPage(),
    }))
    await waitFor(() => expect(result.current.tree.isSuccess).toBe(true))
    const child = await act(() =>
      result.current.create.mutateAsync({
        ownerObjectType: ObjectType.ENTITY,
        ownerObjectId: OWNER_ID,
        wikiPage: {
          parentWikiId: mockEntityWikiPage.id,
          title: 'Child',
          markdown: '',
          attachmentFileHandleIds: [],
        },
      }),
    )
    const childPage: WikiPageReference = { ...subpage, wikiPageId: child.id! }
    const deletedPageQueryKeys = [subpage, childPage].flatMap(wikiPage => [
      keyFactory.getWikiPageQueryKey(wikiPage),
      keyFactory.getWikiAttachmentsQueryKey(wikiPage),
      keyFactory.getWikiPageVersionQueryKey(wikiPage, 1),
    ])
    deletedPageQueryKeys.forEach(queryKey =>
      queryClient.setQueryData(queryKey, {}),
    )
    const rootPageQueryKey = keyFactory.getWikiPageQueryKey({
      ...subpage,
      wikiPageId: mockEntityRootWikiPage.id,
    })
    queryClient.setQueryData(rootPageQueryKey, mockEntityRootWikiPage)

    await act(() =>
      result.current.delete.mutateAsync({
        ...subpage,
        descendantWikiPageIds: [childPage.wikiPageId],
      }),
    )

    await waitFor(() =>
      expect(result.current.tree.data?.map(header => header.id)).toEqual([
        mockEntityRootWikiPage.id,
      ]),
    )
    deletedPageQueryKeys.forEach(queryKey =>
      expect(queryClient.getQueryData(queryKey)).toBeUndefined(),
    )
    expect(queryClient.getQueryData(rootPageQueryKey)).toEqual(
      mockEntityRootWikiPage,
    )
  })
})
