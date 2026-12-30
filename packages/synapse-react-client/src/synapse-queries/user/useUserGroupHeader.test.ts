import { MOCK_ACCESS_TOKEN } from '@/mocks/MockSynapseContext'
import { server } from '@/mocks/msw/server'
import { KeyFactory } from '@/synapse-queries/KeyFactory'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { USER_GROUP_HEADERS_BATCH } from '@/utils/APIConstants'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import {
  UserGroupHeader,
  UserGroupHeaderResponsePage,
} from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import {
  USER_GROUP_HEADERS_BATCH_SIZE,
  useGetUserGroupHeaders,
} from './useUserGroupHeader'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const keyFactory = new KeyFactory(MOCK_ACCESS_TOKEN)

function getHeader(ownerId: string): UserGroupHeader {
  return { ownerId, userName: `user${ownerId}`, isIndividual: true }
}

/** Serves a header for every requested ID and records the IDs of each request */
function serveHeaders() {
  const requestedIdLists: string[][] = []
  server.use(
    http.get(`${REPO}${USER_GROUP_HEADERS_BATCH}`, ({ request }) => {
      const ids = new URL(request.url).searchParams.get('ids')!.split(',')
      requestedIdLists.push(ids)
      const responsePage: UserGroupHeaderResponsePage = {
        children: ids.map(getHeader),
      }
      return HttpResponse.json(responsePage)
    }),
  )
  return requestedIdLists
}

describe('useGetUserGroupHeaders', () => {
  it('requests the IDs in batches of at most the batch size and returns every header in order', async () => {
    const requestedIdLists = serveHeaders()
    const principalIds = Array.from(
      { length: 2 * USER_GROUP_HEADERS_BATCH_SIZE + 1 },
      (_, index) => String(1000 + index),
    )
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()

    const { result } = renderHook(() => useGetUserGroupHeaders(principalIds), {
      wrapper: wrapperFn,
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data).toEqual(principalIds.map(getHeader))
    expect(
      requestedIdLists.map(ids => ids.length).toSorted((a, b) => b - a),
    ).toEqual([USER_GROUP_HEADERS_BATCH_SIZE, USER_GROUP_HEADERS_BATCH_SIZE, 1])
    expect(requestedIdLists.flat().toSorted()).toEqual(principalIds)
    expect(
      queryClient.getQueryData(
        keyFactory.getUserGroupHeaderQueryKey(principalIds.at(-1)!),
      ),
    ).toEqual(getHeader(principalIds.at(-1)!))
  })
})
