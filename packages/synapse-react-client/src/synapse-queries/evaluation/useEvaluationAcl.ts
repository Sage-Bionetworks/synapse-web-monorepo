import { useSynapseContext } from '@/utils/context/SynapseContext'
import {
  AccessControlList,
  SynapseClientError,
  UserEvaluationPermissions,
} from '@sage-bionetworks/synapse-client'
import {
  hashKey,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
  UseQueryOptions,
} from '@tanstack/react-query'

export function useGetEvaluationAcl(
  evaluationId: string,
  options?: Partial<UseQueryOptions<AccessControlList, SynapseClientError>>,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getEvaluationAclQueryKey(evaluationId),
    queryFn: () =>
      synapseClient.evaluationServicesClient.getRepoV1EvaluationEvalIdAcl({
        evalId: evaluationId,
      }),
  })
}

/** What the caller may do with an evaluation queue */
export function useGetUserEvaluationPermissions(
  evaluationId: string,
  options?: Partial<
    UseQueryOptions<UserEvaluationPermissions, SynapseClientError>
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  return useQuery({
    ...options,
    queryKey: keyFactory.getUserEvaluationPermissionsQueryKey(evaluationId),
    queryFn: () =>
      synapseClient.evaluationServicesClient.getRepoV1EvaluationEvalIdPermissions(
        { evalId: evaluationId },
      ),
  })
}

/** Replaces an evaluation queue's ACL; the ACL's `id` is the queue's ID */
export function useUpdateEvaluationAcl(
  options?: Partial<
    UseMutationOptions<AccessControlList, SynapseClientError, AccessControlList>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()
  return useMutation<AccessControlList, SynapseClientError, AccessControlList>({
    ...options,
    mutationFn: accessControlList =>
      synapseClient.evaluationServicesClient.putRepoV1EvaluationAcl({
        accessControlList,
      }),
    onSuccess: async (data, acl, ...rest) => {
      // An evaluation ACL is identified by its queue's ID
      const evaluationId = acl.id!
      const aclQueryKey = keyFactory.getEvaluationAclQueryKey(evaluationId)
      queryClient.setQueryData(aclQueryKey, data)
      // The caller's permissions and access checks on the queue may have changed with its ACL
      await queryClient.invalidateQueries({
        queryKey: keyFactory.getEvaluationByIdQueryKey(evaluationId),
        predicate: query => query.queryHash !== hashKey(aclQueryKey),
      })
      await options?.onSuccess?.(data, acl, ...rest)
    },
  })
}
