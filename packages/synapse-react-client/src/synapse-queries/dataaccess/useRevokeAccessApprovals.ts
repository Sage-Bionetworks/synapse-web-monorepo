import { useSynapseContext } from '@/utils/context/SynapseContext'
import { DeleteRepoV1AccessApprovalRequest } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import { getAllActionsRequiredQueryFilters } from '../QueryFilterUtils'

/**
 * Revokes every access approval that the accessor holds for the access requirement (ACT only).
 */
export function useRevokeAccessApprovals(
  options?: Partial<
    UseMutationOptions<
      void,
      SynapseClientError,
      DeleteRepoV1AccessApprovalRequest
    >
  >,
) {
  const { synapseClient, keyFactory } = useSynapseContext()
  const queryClient = useQueryClient()

  return useMutation<
    void,
    SynapseClientError,
    DeleteRepoV1AccessApprovalRequest
  >({
    ...options,
    mutationFn: request =>
      synapseClient.accessApprovalServicesClient.deleteRepoV1AccessApproval(
        request,
      ),
    onSuccess: async (data, variables, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAccessRequirementStatusQueryKey(
            variables.requirementId,
          ),
        }),
        // Losing an approval can add actions required to download the requirement's subjects
        ...getAllActionsRequiredQueryFilters(keyFactory).map(filter =>
          queryClient.invalidateQueries(filter),
        ),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
