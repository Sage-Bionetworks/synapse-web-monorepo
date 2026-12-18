import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type SetTeamMemberIsAdminVariables = {
  teamId: string
  principalId: string
  isAdmin: boolean
}

/** Makes a team member a manager (admin) of the team, or a plain member */
export function useSetTeamMemberIsAdmin(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, SetTeamMemberIsAdminVariables>
  >,
) {
  const { keyFactory, synapseClient } = useSynapseContext()
  const queryClient = useQueryClient()
  return useMutation<void, SynapseClientError, SetTeamMemberIsAdminVariables>({
    ...options,
    mutationFn: ({ teamId, principalId, isAdmin }) =>
      synapseClient.teamMemberPermissionServicesClient.putRepoV1TeamIdMemberPrincipalIdPermission(
        { id: teamId, principalId, isAdmin },
      ),
    onSuccess: async (data, variables, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamMembersQueryKey(variables.teamId),
        }),
        queryClient.invalidateQueries({
          queryKey: keyFactory.getIsUserMemberOfTeamQueryKey(
            variables.teamId,
            variables.principalId,
          ),
        }),
        // Synapse keeps a team's managers in its ACL, so the change rewrites it
        queryClient.invalidateQueries({
          queryKey: keyFactory.getTeamAclQueryKey(variables.teamId),
        }),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
