import { SynapseClientError, useSynapseContext } from '@/utils'
import {
  AccessApprovalNotificationRequest,
  AccessApprovalNotificationResponse,
  AccessorGroupRequest,
  AccessorGroupResponse,
  AccessorGroupRevokeRequest,
  OpenSubmissionPage,
  SubmissionPage,
  SubmissionPageRequest,
} from '@sage-bionetworks/synapse-client'
import {
  InfiniteData,
  QueryKey,
  useInfiniteQuery,
  UseInfiniteQueryOptions,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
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

export function useListAccessorGroupsInfinite(
  request: Omit<AccessorGroupRequest, 'nextPageToken'>,
  options?: NextPageTokenInfiniteQueryOptions<AccessorGroupResponse>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useInfiniteQuery({
    ...options,
    queryKey: keyFactory.getAccessorGroupsQueryKey(request),
    queryFn: context =>
      synapseClient.accessApprovalServicesClient.postRepoV1AccessApprovalGroup({
        accessorGroupRequest: {
          ...request,
          nextPageToken: context.pageParam,
        },
      }),
    initialPageParam: undefined,
    getNextPageParam: page => page.nextPageToken,
  })
}

/** Revokes the approvals of one submitter's accessor group */
export function useRevokeAccessorGroup(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, AccessorGroupRevokeRequest>
  >,
) {
  const queryClient = useQueryClient()
  const { keyFactory, synapseClient } = useSynapseContext()
  return useMutation({
    ...options,
    mutationFn: accessorGroupRevokeRequest =>
      synapseClient.accessApprovalServicesClient.putRepoV1AccessApprovalGroupRevoke(
        { accessorGroupRevokeRequest },
      ),
    onSuccess: async (data, request, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllAccessorGroupsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.searchAccessApprovalsQueryKey(),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllAccessApprovalInfoQueryKey(),
        }),
      ])
      await options?.onSuccess?.(data, request, ...rest)
    },
  })
}

/** The approval notifications Synapse sent to the recipients for one access requirement */
export function useGetAccessApprovalNotifications(
  request: AccessApprovalNotificationRequest,
  options?: Partial<
    UseQueryOptions<AccessApprovalNotificationResponse, SynapseClientError>
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getAccessApprovalNotificationsQueryKey(request),
    queryFn: () =>
      synapseClient.accessApprovalServicesClient.postRepoV1AccessApprovalNotifications(
        { accessApprovalNotificationRequest: request },
      ),
  })
}
