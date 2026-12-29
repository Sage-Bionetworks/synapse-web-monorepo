import { useSynapseContext } from '@/utils/context/SynapseContext'
import { DockerCommit } from '@sage-bionetworks/synapse-client'
import { SynapseClientError } from '@sage-bionetworks/synapse-client/util/SynapseClientError'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'
import { invalidateAllQueriesForEntity } from '../QueryFilterUtils'

export type AddDockerCommitVariables = {
  /** ID of the (external) Docker repository */
  entityId: string
  dockerCommit: DockerCommit
}

/** Adds a commit (digest and optional tag) to an external Docker repository. */
export function useAddDockerCommit(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, AddDockerCommitVariables>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()

  return useMutation<void, SynapseClientError, AddDockerCommitVariables>({
    ...options,
    mutationFn: ({ entityId, dockerCommit }) =>
      synapseClient.dockerCommitServicesClient.postRepoV1EntityIdDockerCommit({
        id: entityId,
        dockerCommit,
      }),
    onSuccess: async (data, variables, ...rest) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getDockerTagsQueryKey(variables.entityId),
        }),
        invalidateAllQueriesForEntity(
          queryClient,
          keyFactory,
          variables.entityId,
        ),
      ])
      await options?.onSuccess?.(data, variables, ...rest)
    },
  })
}
