import SynapseClient from '@/synapse-client'
import { SynapseClientError, useSynapseContext } from '@/utils'
import {
  ACCESS_TYPE,
  EvaluationRoundListResponse,
} from '@sage-bionetworks/synapse-client'
import {
  Evaluation,
  GetEvaluationParameters,
  PaginatedResults,
} from '@sage-bionetworks/synapse-types'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { getNextPageParamForPaginatedResults } from '../InfiniteQueryUtils'
import { parseBooleanResult } from '../parseBooleanResult'

export function useGetEvaluation(
  evaluationId: string,
  options?: Partial<UseQueryOptions<Evaluation, SynapseClientError>>,
) {
  const { accessToken, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEvaluationByIdQueryKey(evaluationId),
    queryFn: () => SynapseClient.getEvaluation(evaluationId, accessToken),
  })
}

/**
 * Whether the caller has the given access to an evaluation.
 */
export function useGetEvaluationAccess(
  evaluationId: string,
  accessType: ACCESS_TYPE,
  options?: Partial<UseQueryOptions<boolean, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEvaluationAccessQueryKey(evaluationId, accessType),
    queryFn: async () => {
      const response: unknown =
        await synapseClient.evaluationServicesClient.getRepoV1EvaluationEvalIdAccess(
          { evalId: evaluationId, accessType },
        )
      return parseBooleanResult(response)
    },
  })
}

export function useGetEvaluationsInfinite<
  TData = InfiniteData<PaginatedResults<Evaluation>>,
>(
  request: GetEvaluationParameters = {},
  options?: Partial<
    UseInfiniteQueryOptions<
      PaginatedResults<Evaluation>,
      SynapseClientError,
      TData,
      QueryKey,
      number | undefined
    >
  >,
) {
  const LIMIT = 100
  const { accessToken, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()

  return useInfiniteQuery<
    PaginatedResults<Evaluation>,
    SynapseClientError,
    TData,
    QueryKey,
    number | undefined
  >({
    ...options,
    queryKey: keyFactory.getEvaluationsQueryKey(request),
    queryFn: async context => {
      const responsePage = await SynapseClient.getEvaluations(
        { ...request, limit: LIMIT, offset: context.pageParam },
        accessToken,
      )

      // Update the cache with each individual evaluation
      responsePage.results.forEach(evaluation => {
        queryClient.setQueryData(
          keyFactory.getEvaluationByIdQueryKey(evaluation.id!),
          evaluation,
        )
      })

      return responsePage
    },
    initialPageParam: undefined,
    getNextPageParam: getNextPageParamForPaginatedResults,
  })
}

export function useGetEvaluationRoundsInfinite<
  TData = InfiniteData<EvaluationRoundListResponse>,
>(
  evaluationId: string,
  options?: Partial<
    UseInfiniteQueryOptions<
      EvaluationRoundListResponse,
      SynapseClientError,
      TData,
      QueryKey,
      EvaluationRoundListResponse['nextPageToken']
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()

  return useInfiniteQuery<
    EvaluationRoundListResponse,
    SynapseClientError,
    TData,
    QueryKey,
    EvaluationRoundListResponse['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getEvaluationRoundsQueryKey(evaluationId),
    queryFn: context =>
      synapseClient.evaluationServicesClient.postRepoV1EvaluationEvalIdRoundList(
        {
          evalId: evaluationId,
          evaluationRoundListRequest: {
            nextPageToken: context.pageParam,
          },
        },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}
