import { useSynapseContext } from '@/utils/context/SynapseContext'
import { PublicSubmissionInfoPage } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query'

/**
 * List the public answers of the approved submissions to a JsonSchemaAccessRequirement or
 * ManagedACTAccessRequirement, one page at a time.
 * @see POST /repo/v1/accessRequirement/{requirementId}/publicSubmissionInfo
 */
export function useGetPublicSubmissionInfoInfinite<
  TData = InfiniteData<PublicSubmissionInfoPage>,
>(
  accessRequirementId: string,
  options?: Partial<
    UseInfiniteQueryOptions<
      PublicSubmissionInfoPage,
      SynapseClientError,
      TData,
      QueryKey,
      PublicSubmissionInfoPage['nextPageToken']
    >
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery<
    PublicSubmissionInfoPage,
    SynapseClientError,
    TData,
    QueryKey,
    PublicSubmissionInfoPage['nextPageToken']
  >({
    ...options,
    queryKey: keyFactory.getPublicSubmissionInfoQueryKey(accessRequirementId),
    queryFn: context =>
      synapseClient.dataAccessServicesClient.postRepoV1AccessRequirementRequirementIdPublicSubmissionInfo(
        {
          requirementId: accessRequirementId,
          publicSubmissionInfoPageRequest: {
            accessRequirementId,
            nextPageToken: context.pageParam,
          },
        },
      ),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}
