import { useSynapseContext } from '@/utils/context/SynapseContext'
import { Challenge, SynapseClientError } from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type CreateChallengeInput = {
  /** The project that runs the challenge */
  projectId: string
  /** The team whose members take part in the challenge */
  participantTeamId: string
}

export type DeleteChallengeInput = {
  challengeId: string
  /** The project the challenge belongs to */
  projectId: string
}

/**
 * Associates a challenge with a project.
 */
export function useCreateChallenge(
  options?: UseMutationOptions<
    Challenge,
    SynapseClientError,
    CreateChallengeInput
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<Challenge, SynapseClientError, CreateChallengeInput>({
    ...options,
    mutationFn: challenge =>
      synapseClient.challengeServicesClient.postRepoV1Challenge({ challenge }),
    onSuccess: async (data, input, ...rest) => {
      queryClient.setQueryData(
        keyFactory.getEntityChallengeQueryKey(input.projectId),
        data,
      )
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}

/**
 * Removes a project's challenge.
 */
export function useDeleteChallenge(
  options?: UseMutationOptions<void, SynapseClientError, DeleteChallengeInput>,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, DeleteChallengeInput>({
    ...options,
    mutationFn: ({ challengeId }) =>
      synapseClient.challengeServicesClient.deleteRepoV1ChallengeChallengeId({
        challengeId: Number(challengeId),
      }),
    onSuccess: async (data, input, ...rest) => {
      // Reset rather than invalidate: a failed refetch would keep the deleted challenge as data
      await queryClient.resetQueries({
        queryKey: keyFactory.getEntityChallengeQueryKey(input.projectId),
      })
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}
