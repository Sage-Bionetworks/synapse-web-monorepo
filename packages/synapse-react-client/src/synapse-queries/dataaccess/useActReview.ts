import { SynapseClientError, useSynapseContext } from '@/utils'
import {
  OpenSubmissionPage,
  SubmissionPage,
  SubmissionPageRequest,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query'

type NextPageTokenInfiniteQueryOptions<TPage> = Partial<
  UseInfiniteQueryOptions<
    TPage,
    SynapseClientError,
    InfiniteData<TPage>,
    QueryKey,
    string | undefined
  >
>

/** The data access submissions of one access requirement; `request.accessRequirementId` is required */
export function useGetAccessRequirementSubmissionsInfinite(
  request: Omit<SubmissionPageRequest, 'nextPageToken'>,
  options?: NextPageTokenInfiniteQueryOptions<SubmissionPage>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery({
    ...options,
    queryKey: keyFactory.getAccessRequirementSubmissionsQueryKey(request),
    queryFn: context =>
      synapseClient.dataAccessServicesClient.postRepoV1AccessRequirementRequirementIdSubmissions(
        {
          requirementId: request.accessRequirementId!,
          submissionPageRequest: {
            ...request,
            nextPageToken: context.pageParam,
          },
        },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/** The access requirements that have submitted data access submissions, with their counts */
export function useGetOpenSubmissionsInfinite(
  options?: NextPageTokenInfiniteQueryOptions<OpenSubmissionPage>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery({
    ...options,
    queryKey: keyFactory.getOpenSubmissionsQueryKey(),
    queryFn: context =>
      synapseClient.dataAccessServicesClient.getRepoV1DataAccessSubmissionOpenSubmissions(
        { nextPageToken: context.pageParam },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}
