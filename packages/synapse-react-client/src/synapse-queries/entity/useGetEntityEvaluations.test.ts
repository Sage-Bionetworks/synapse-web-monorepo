import { mockEvaluationQueue } from '@/mocks/entity/mockEvaluationQueue'
import { getEntityEvaluationsHandler } from '@/mocks/msw/handlers/evaluationHandlers'
import { server } from '@/mocks/msw/server'
import { useGetEntityEvaluations } from '@/synapse-queries/entity/useEntity'
import { createWrapper } from '@/testutils/TestingLibraryUtils'
import {
  BackendDestinationEnum,
  getEndpoint,
} from '@/utils/functions/getEndpoint'
import { ACCESS_TYPE } from '@sage-bionetworks/synapse-types'
import { renderHook, waitFor } from '@testing-library/react'

const REPO = getEndpoint(BackendDestinationEnum.REPO_ENDPOINT)
const PROJECT_ID = mockEvaluationQueue.contentSource!
const sharedQueue = { ...mockEvaluationQueue, id: '1' }
const unsharedQueue = { ...mockEvaluationQueue, id: '2' }

describe('useGetEntityEvaluations', () => {
  it('caches the lists for different parameters separately', async () => {
    server.use(
      getEntityEvaluationsHandler(
        REPO,
        [sharedQueue, unsharedQueue],
        [sharedQueue.id],
      ),
    )
    const { result } = renderHook(
      () => ({
        all: useGetEntityEvaluations(PROJECT_ID),
        shareable: useGetEntityEvaluations(PROJECT_ID, {
          accessType: ACCESS_TYPE.CHANGE_PERMISSIONS,
        }),
      }),
      { wrapper: createWrapper() },
    )

    await waitFor(() => {
      expect(result.current.all.data?.map(({ id }) => id)).toEqual(['1', '2'])
      expect(result.current.shareable.data?.map(({ id }) => id)).toEqual(['1'])
    })
  })
})
