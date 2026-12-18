import {
  getWikiHeaderTreeHandler,
  getWikiOrderHintHandler,
} from '@/mocks/msw/handlers/wikiHandlers'
import { server } from '@/mocks/msw/server'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { V2WikiHeader } from '@sage-bionetworks/synapse-client'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useWikiPageTree } from './useWikiPageTree'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)

const HEADERS: V2WikiHeader[] = [
  { id: '1', title: '' },
  { id: '2', title: 'A', parentId: '1' },
  { id: '3', title: 'B', parentId: '1' },
]

async function getChildIds(idList: string[] | 'error') {
  server.use(
    getWikiHeaderTreeHandler(REPO, HEADERS),
    idList === 'error'
      ? http.get(`${REPO}/repo/v1/entity/:ownerId/wiki2orderhint`, () =>
          HttpResponse.json({ reason: 'Not found' }, { status: 404 }),
        )
      : getWikiOrderHintHandler(REPO, idList),
  )
  const { result } = renderHook(() => useWikiPageTree('syn123'), {
    wrapper: createWrapper(),
  })
  await waitFor(() => expect(result.current.isLoading).toBe(false))
  return result.current.root?.children.map(child => child.id)
}

describe('useWikiPageTree', () => {
  it('orders the pages by the order hint', async () => {
    expect(await getChildIds(['3'])).toEqual(['3', '2'])
  })

  it('keeps server order when the order hint cannot be loaded', async () => {
    expect(await getChildIds('error')).toEqual(['2', '3'])
  })
})
