import {
  MOCK_EVALUATION_ID,
  mockEvaluationQueue,
} from '@/mocks/entity/mockEvaluationQueue'
import { getEntityEvaluationsHandler } from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import { useGetEntityEvaluations } from '@/synapse-queries/entity/useEntity'
import { useGetShareableEvaluations } from '@/synapse-queries/entity/useGetShareableEvaluations'
import { createWrapperAndQueryClient } from '@/testutils/TestingLibraryUtils'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ACCESS_TYPE } from '@sage-bionetworks/synapse-types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { useDeleteEvaluation } from './useDeleteEvaluation'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = mockEvaluationQueue.contentSource!

describe('useDeleteEvaluation', () => {
  it("deletes the queue, forgets it, and refreshes the evaluation lists and its project's lists", async () => {
    server.use(getEntityEvaluationsHandler(REPO, [mockEvaluationQueue]))
    const { wrapperFn, queryClient } = createWrapperAndQueryClient()
    const { result } = renderHook(
      () => ({
        keyFactory: useSynapseContext().keyFactory,
        shareable: useGetShareableEvaluations(PROJECT_ID),
        entityShareable: useGetEntityEvaluations(PROJECT_ID, {
          accessType: ACCESS_TYPE.CHANGE_PERMISSIONS,
        }),
        deleteEvaluation: useDeleteEvaluation(),
      }),
      { wrapper: wrapperFn },
    )
    await waitFor(() => {
      expect(result.current.shareable.data).toHaveLength(1)
      expect(result.current.entityShareable.data).toHaveLength(1)
    })
    const { keyFactory } = result.current
    const byIdKey = keyFactory.getEvaluationByIdQueryKey(MOCK_EVALUATION_ID)
    const listKey = keyFactory.getEvaluationsQueryKey({})
    queryClient.setQueryData(byIdKey, mockEvaluationQueue)
    queryClient.setQueryData(listKey, { pages: [], pageParams: [] })

    const deleted = vi.fn()
    server.use(
      http.delete(`${REPO}/repo/v1/evaluation/:evaluationId`, ({ params }) => {
        deleted(params.evaluationId)
        return new HttpResponse(null, { status: 200 })
      }),
      getEntityEvaluationsHandler(REPO, []),
    )
    await act(() =>
      result.current.deleteEvaluation.mutateAsync({
        evaluationId: MOCK_EVALUATION_ID,
        contentSource: PROJECT_ID,
      }),
    )

    expect(deleted).toHaveBeenCalledWith(MOCK_EVALUATION_ID)
    expect(queryClient.getQueryData(byIdKey)).toBeUndefined()
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true)
    await waitFor(() => {
      expect(result.current.shareable.data).toEqual([])
      expect(result.current.entityShareable.data).toEqual([])
    })
  })
})
