import { getAllOfPaginatedService } from '@/synapse-client/SynapseClient'
import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  ACCESS_TYPE,
  Evaluation,
  SynapseClientError,
} from '@sage-bionetworks/synapse-client'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'

/** Shareable evaluations are requested in pages of this size */
export const SHAREABLE_EVALUATIONS_PAGE_LIMIT = 100

/**
 * Every evaluation queue whose content source is the entity and whose permissions the user may change,
 * the queues a challenge's managers administer.
 */
export function useGetShareableEvaluations(
  entityId: string,
  options?: Partial<UseQueryOptions<Evaluation[], SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getAllEntityShareableEvaluationsQueryKey(entityId),
    queryFn: () =>
      getAllOfPaginatedService<Evaluation>(async (limit, offset) => {
        const { results = [], totalNumberOfResults = 0 } =
          await synapseClient.evaluationServicesClient.getRepoV1EntityIdEvaluation(
            {
              id: entityId,
              accessType: ACCESS_TYPE.CHANGE_PERMISSIONS,
              offset,
              limit,
            },
          )
        return { results, totalNumberOfResults }
      }, SHAREABLE_EVALUATIONS_PAGE_LIMIT),
  })
}
