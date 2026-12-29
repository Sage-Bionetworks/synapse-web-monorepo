import { useSynapseContext } from '@/utils/context/SynapseContext'
import { SynapseClientError } from '@sage-bionetworks/synapse-client'
import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from '@tanstack/react-query'

export type DeleteEvaluationInput = {
  evaluationId: string
  /** The queue's content source, whose evaluation lists are refreshed */
  contentSource?: string
}

/** Deletes an evaluation queue */
export function useDeleteEvaluation(
  options?: Partial<
    UseMutationOptions<void, SynapseClientError, DeleteEvaluationInput>
  >,
) {
  const queryClient = useQueryClient()
  const { synapseClient, keyFactory } = useSynapseContext()
  return useMutation<void, SynapseClientError, DeleteEvaluationInput>({
    ...options,
    mutationFn: ({ evaluationId }) =>
      synapseClient.evaluationServicesClient.deleteRepoV1EvaluationEvalId({
        evalId: evaluationId,
      }),
    onSuccess: async (data, input, ...rest) => {
      queryClient.removeQueries({
        queryKey: keyFactory.getEvaluationByIdQueryKey(input.evaluationId),
      })
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: keyFactory.getAllEvaluationsQueryKey(),
        }),
        input.contentSource &&
          queryClient.invalidateQueries({
            queryKey: keyFactory.getEntityEvaluationsQueryKey(
              input.contentSource,
            ),
          }),
        input.contentSource &&
          queryClient.invalidateQueries({
            queryKey: keyFactory.getEntityShareableEvaluationsQueryKey(
              input.contentSource,
            ),
          }),
      ])
      await options?.onSuccess?.(data, input, ...rest)
    },
  })
}
