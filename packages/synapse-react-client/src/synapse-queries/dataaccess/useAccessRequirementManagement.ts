import { useGetCurrentUserProfile } from '@/synapse-queries/user/useUserBundle'
import { getAllOfPaginatedService } from '@/synapse-client/SynapseClient'
import { getAllActionsRequiredQueryFilters } from '@/synapse-queries/QueryFilterUtils'
import { SynapseClientError, useSynapseContext } from '@/utils'
import { AccessRequirementSubject } from '@/utils/places/AccessRequirementPlaceToken'
import {
  AccessRequirement,
  AccessRequirementConversionRequest,
  AccessRequirementPermissions,
  BatchAccessApprovalInfoResponse,
  DataaccessSubmission,
  PaginatedResultsOfAccessRequirement,
  RestrictableObjectType,
  SynapseClient,
} from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'
import { useMemo } from 'react'

export const SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE = 30

function getSubjectAccessRequirementsPage(
  client: SynapseClient,
  subject: AccessRequirementSubject,
  limit: number,
  offset: number,
): Promise<PaginatedResultsOfAccessRequirement> {
  const request = { id: subject.id, limit, offset }
  switch (subject.type) {
    case RestrictableObjectType.ENTITY:
      return client.accessRequirementServicesClient.getRepoV1EntityIdAccessRequirement(
        request,
      )
    case RestrictableObjectType.TEAM:
      return client.accessRequirementServicesClient.getRepoV1TeamIdAccessRequirement(
        request,
      )
  }
}

/** Every access requirement of an entity or team, in the server's order */
export function getAllSubjectAccessRequirements(
  client: SynapseClient,
  subject: AccessRequirementSubject,
): Promise<AccessRequirement[]> {
  // The endpoints report no total; the helper stops at a short page
  return getAllOfPaginatedService(async (limit, offset) => {
    const { results = [] } = await getSubjectAccessRequirementsPage(
      client,
      subject,
      limit,
      offset,
    )
    return { results, totalNumberOfResults: 0 }
  }, SUBJECT_ACCESS_REQUIREMENTS_PAGE_SIZE)
}

/** One access requirement as the generated client types it */
export function useGetGeneratedAccessRequirement(
  accessRequirementId: string,
  options?: Partial<UseQueryOptions<AccessRequirement, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey:
      keyFactory.getGeneratedAccessRequirementQueryKey(accessRequirementId),
    queryFn: () =>
      synapseClient.accessRequirementServicesClient.getRepoV1AccessRequirementRequirementId(
        { requirementId: accessRequirementId },
      ),
  })
}

/** Every access requirement of an entity or team */
export function useGetSubjectAccessRequirements(
  subject: AccessRequirementSubject,
  options?: Partial<UseQueryOptions<AccessRequirement[], SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getSubjectAccessRequirementsQueryKey(subject),
    queryFn: () => getAllSubjectAccessRequirements(synapseClient, subject),
  })
}

/** Whether the current user has an approval for each access requirement; runs only when signed in */
export function useGetAccessApprovalInfo(
  accessRequirementIds: string[],
  options?: Partial<
    UseQueryOptions<BatchAccessApprovalInfoResponse, SynapseClientError>
  >,
) {
  const { accessToken, keyFactory, synapseClient } = useSynapseContext()
  const isSignedIn = accessToken != null
  const { data: currentUserProfile } = useGetCurrentUserProfile({
    enabled: isSignedIn,
  })
  const userId = currentUserProfile?.ownerId
  return useQuery({
    ...options,
    enabled: isSignedIn && userId != null && (options?.enabled ?? true),
    queryKey: keyFactory.getAccessApprovalInfoQueryKey(
      userId ?? '',
      accessRequirementIds,
    ),
    queryFn: () =>
      synapseClient.accessApprovalServicesClient.postRepoV1AccessApprovalInformation(
        {
          batchAccessApprovalInfoRequest: {
            userId,
            accessRequirementIds,
          },
        },
      ),
  })
}

export function useGetAccessRequirementPermissions(
  accessRequirementId: string,
  options?: Partial<
    UseQueryOptions<AccessRequirementPermissions, SynapseClientError>
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey:
      keyFactory.getAccessRequirementPermissionsQueryKey(accessRequirementId),
    queryFn: () =>
      synapseClient.accessRequirementServicesClient.getRepoV1AccessRequirementRequirementIdPermissions(
        { requirementId: accessRequirementId },
      ),
  })
}

/**
 * Refreshes every cached read an access requirement change can affect: all access requirements (by ID, by subject,
 * by team, search, statuses and restriction information), entity requirement lists, and the actions required.
 */
export function useInvalidateAccessRequirementQueries(): () => Promise<void> {
  const queryClient = useQueryClient()
  const { keyFactory } = useSynapseContext()
  return useMemo(
    () => async () => {
      await Promise.all([
        // Also covers each team's requirement list
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAccessRequirementQueryKey(),
        }),
        // Also covers each entity's requirement list, and its actions required
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllEntityDataQueryKey(),
        }),
        ...getAllActionsRequiredQueryFilters(keyFactory).map(filter =>
          queryClient.invalidateQueries(filter),
        ),
      ])
    },
    [queryClient, keyFactory],
  )
}

/** Deletes an access requirement (and its approvals) by ID */
export function useDeleteAccessRequirement(
  options?: Partial<UseMutationOptions<void, SynapseClientError, string>>,
) {
  const { synapseClient } = useSynapseContext()
  const invalidateAccessRequirementQueries =
    useInvalidateAccessRequirementQueries()
  return useMutation({
    ...options,
    mutationFn: accessRequirementId =>
      synapseClient.accessRequirementServicesClient.deleteRepoV1AccessRequirementRequirementId(
        { requirementId: accessRequirementId },
      ),
    onSuccess: async (data, accessRequirementId, ...rest) => {
      await invalidateAccessRequirementQueries()
      await options?.onSuccess?.(data, accessRequirementId, ...rest)
    },
  })
}

/** Converts a legacy ACT access requirement to a managed one */
export function useConvertAccessRequirement(
  options?: Partial<
    UseMutationOptions<
      AccessRequirement,
      SynapseClientError,
      AccessRequirementConversionRequest
    >
  >,
) {
  const { synapseClient } = useSynapseContext()
  const invalidateAccessRequirementQueries =
    useInvalidateAccessRequirementQueries()
  return useMutation({
    ...options,
    mutationFn: accessRequirementConversionRequest =>
      synapseClient.accessRequirementServicesClient.putRepoV1AccessRequirementConversion(
        { accessRequirementConversionRequest },
      ),
    onSuccess: async (data, request, ...rest) => {
      await invalidateAccessRequirementQueries()
      await options?.onSuccess?.(data, request, ...rest)
    },
  })
}

/** The data access submission a discussion thread belongs to; only reviewers of its access requirement may read it */
export function getSubmissionForThread(
  threadId: string,
  client: SynapseClient,
): Promise<DataaccessSubmission> {
  return client.dataAccessServicesClient.getRepoV1DataAccessSubmissionThreadThreadId(
    { threadId },
  )
}

export function useGetSubmissionForThread(
  threadId: string,
  options?: Partial<UseQueryOptions<DataaccessSubmission, SynapseClientError>>,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getDataAccessSubmissionForThreadQueryKey(threadId),
    queryFn: () => getSubmissionForThread(threadId, synapseClient),
  })
}
