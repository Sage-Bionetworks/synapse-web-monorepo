import { server } from '@/mocks/msw/server'
import { mockEntityRootWikiPage, mockEntityWikiPage } from '@/mocks/mockWiki'
import { mockEntityRootWikiPageKey } from '@/mocks/mockWikiPageKey'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ObjectType } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  useGetWikiHeaderTree,
  useGetWikiHistoryInfinite,
  useGetWikiPageVersion,
  WIKI_HEADER_TREE_PAGE_SIZE,
  WIKI_HISTORY_PAGE_SIZE,
} from './useWikiNavigation'
import type { WikiPageReference } from './WikiPageReference'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const OWNER_ID = mockEntityRootWikiPageKey.ownerObjectId

function headers(count: number, from = 0) {
  return Array.from({ length: count }, (_, i) => ({
    id: String(from + i),
    title: `Page ${from + i}`,
  }))
}

describe('useGetWikiHeaderTree', () => {
  it("returns every page of the owner's wiki", async () => {
    const { result } = renderHook(
      () => useGetWikiHeaderTree(ObjectType.ENTITY, OWNER_ID),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual([
      { id: mockEntityRootWikiPage.id, title: '' },
      {
        id: mockEntityWikiPage.id,
        title: mockEntityWikiPage.title,
        parentId: mockEntityRootWikiPage.id,
      },
    ])
  })

  it('reads the tree in pages until one comes back short', async () => {
    const offsets: string[] = []
    server.use(
      http.get(
        `${REPO}/repo/v1/evaluation/:ownerId/wikiheadertree2`,
        ({ request }) => {
          const offset = new URL(request.url).searchParams.get('offset')!
          offsets.push(offset)
          return HttpResponse.json({
            results:
              offset === '0'
                ? headers(WIKI_HEADER_TREE_PAGE_SIZE)
                : headers(1, WIKI_HEADER_TREE_PAGE_SIZE),
          })
        },
      ),
    )
    const { result } = renderHook(
      () => useGetWikiHeaderTree(ObjectType.EVALUATION, '9614'),
      { wrapper: createWrapper() },
    )

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toHaveLength(WIKI_HEADER_TREE_PAGE_SIZE + 1)
    expect(offsets).toEqual(['0', String(WIKI_HEADER_TREE_PAGE_SIZE)])
  })
})

describe('useGetWikiHistoryInfinite', () => {
  const wikiPage: WikiPageReference = {
    ownerObjectType: ObjectType.ACCESS_REQUIREMENT,
    ownerObjectId: '1',
    wikiPageId: '2',
  }

  it('loads older versions a page at a time, stopping at a short page', async () => {
    server.use(
      http.get(
        `${REPO}/repo/v1/access_requirement/1/wiki2/2/wikihistory`,
        ({ request }) => {
          const offset = Number(new URL(request.url).searchParams.get('offset'))
          const count = offset === 0 ? WIKI_HISTORY_PAGE_SIZE : 3
          return HttpResponse.json({
            results: Array.from({ length: count }, (_, i) => ({
              version: String(offset + i),
            })),
          })
        },
      ),
    )
    const { result } = renderHook(() => useGetWikiHistoryInfinite(wikiPage), {
      wrapper: createWrapper(),
    })
    await waitFor(() => expect(result.current.hasNextPage).toBe(true))

    await act(() => result.current.fetchNextPage())

    await waitFor(() => expect(result.current.data?.pages).toHaveLength(2))
    expect(result.current.data?.pages[1].results?.[0].version).toBe(
      String(WIKI_HISTORY_PAGE_SIZE),
    )
    expect(result.current.hasNextPage).toBe(false)
  })
})

describe('useGetWikiPageVersion', () => {
  it('asks for the page at the given version', async () => {
    let requestedVersion: string | null = null
    server.use(
      http.get(`${REPO}/repo/v1/entity/syn1/wiki/3`, ({ request }) => {
        requestedVersion = new URL(request.url).searchParams.get('wikiVersion')
        return HttpResponse.json({ id: '3', markdown: 'An older version' })
      }),
    )
    const { result } = renderHook(
      () =>
        useGetWikiPageVersion(
          {
            ownerObjectType: ObjectType.ENTITY,
            ownerObjectId: 'syn1',
            wikiPageId: '3',
          },
          2,
        ),
      { wrapper: createWrapper() },
    )

    await waitFor(() =>
      expect(result.current.data?.markdown).toBe('An older version'),
    )
    expect(requestedVersion).toBe('2')
  })
})
